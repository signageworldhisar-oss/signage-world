import { savePosts, type PostItem } from "./store";

const MAX_TRIES = 3;

function env(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

const version = () => process.env.GRAPH_VERSION || "v23.0";

async function graph<T = Record<string, unknown>>(
  method: "GET" | "POST",
  path: string,
  params: Record<string, string>,
  retries = 0,
): Promise<T> {
  const body = new URLSearchParams(params);
  const url = `https://graph.facebook.com/${version()}/${path}` + (method === "GET" ? `?${body}` : "");
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, {
        method,
        body: method === "POST" ? body : undefined,
        signal: AbortSignal.timeout(25_000),
        cache: "no-store",
      });
      const data = (await res.json()) as { error?: { message?: string; code?: number } } & T;
      if (!res.ok || data.error) {
        throw new Error(`Meta error ${res.status}: ${data.error?.message ?? "unknown"} (code ${data.error?.code ?? "-"})`);
      }
      return data;
    } catch (e) {
      const isNetwork = e instanceof TypeError || (e instanceof Error && /abort|timeout|fetch failed/i.test(e.message));
      if (!isNetwork || attempt >= retries) throw e;
    }
  }
}

async function waitReady(id: string, token: string, seconds = 40): Promise<void> {
  const deadline = Date.now() + seconds * 1000;
  while (Date.now() < deadline) {
    const r = await graph<{ status_code?: string }>("GET", id, { fields: "status_code", access_token: token }, 1);
    if (r.status_code === "FINISHED") return;
    if (r.status_code === "ERROR" || r.status_code === "EXPIRED") {
      throw new Error(`Instagram could not process the media (${r.status_code}). Use JPEG, ratio 4:5 to 1.91:1.`);
    }
    await new Promise((r2) => setTimeout(r2, 2500));
  }
  throw new Error("Instagram media was not ready in time");
}

async function postFacebook(post: PostItem): Promise<string> {
  const pageId = env("FB_PAGE_ID");
  const user = env("META_TOKEN");
  const { access_token: pageToken } = await graph<{ access_token: string }>(
    "GET", pageId, { fields: "access_token", access_token: user }, 1,
  );
  const message = post.fbCaption ?? post.caption;
  if (post.images.length === 1) {
    const r = await graph<{ post_id?: string; id: string }>("POST", `${pageId}/photos`, {
      url: post.images[0], caption: message, access_token: pageToken,
    });
    return r.post_id ?? r.id;
  }
  const ids = await Promise.all(
    post.images.map(async (u) =>
      (await graph<{ id: string }>("POST", `${pageId}/photos`, {
        url: u, published: "false", access_token: pageToken,
      }, 1)).id,
    ),
  );
  const params: Record<string, string> = { message, access_token: pageToken };
  ids.forEach((id, i) => { params[`attached_media[${i}]`] = JSON.stringify({ media_fbid: id }); });
  return (await graph<{ id: string }>("POST", `${pageId}/feed`, params)).id;
}

async function postInstagram(post: PostItem): Promise<string> {
  const ig = env("IG_USER_ID");
  const token = env("META_TOKEN");
  let creation: string;
  if (post.images.length === 1) {
    creation = (await graph<{ id: string }>("POST", `${ig}/media`, {
      image_url: post.images[0], caption: post.caption, access_token: token,
    }, 1)).id;
  } else {
    const kids = await Promise.all(
      post.images.map(async (u) => {
        const id = (await graph<{ id: string }>("POST", `${ig}/media`, {
          image_url: u, is_carousel_item: "true", access_token: token,
        }, 1)).id;
        await waitReady(id, token);
        return id;
      }),
    );
    creation = (await graph<{ id: string }>("POST", `${ig}/media`, {
      media_type: "CAROUSEL", children: kids.join(","), caption: post.caption, access_token: token,
    }, 1)).id;
  }
  await waitReady(creation, token);
  return (await graph<{ id: string }>("POST", `${ig}/media_publish`, { creation_id: creation, access_token: token })).id;
}

/**
 * Publish one post to the platforms that have not succeeded yet. Never posts the
 * same platform twice: an existing fbPostId / igPostId is skipped. Saves the result.
 */
export async function publishPost(post: PostItem): Promise<PostItem> {
  const next: PostItem = { ...post, tries: post.tries + 1, error: undefined };
  const errors: string[] = [];
  const dry = process.env.DRY_RUN === "1";

  const jobs: Promise<void>[] = [];
  if (post.platforms.fb && !post.fbPostId) {
    jobs.push(
      (dry ? Promise.resolve("dry-run-fb") : postFacebook(post))
        .then((id) => { next.fbPostId = id; })
        .catch((e: Error) => { errors.push(`Facebook: ${e.message}`); }),
    );
  }
  if (post.platforms.ig && !post.igPostId) {
    jobs.push(
      (dry ? Promise.resolve("dry-run-ig") : postInstagram(post))
        .then((id) => { next.igPostId = id; })
        .catch((e: Error) => { errors.push(`Instagram: ${e.message}`); }),
    );
  }
  await Promise.all(jobs);

  const fbDone = !post.platforms.fb || Boolean(next.fbPostId);
  const igDone = !post.platforms.ig || Boolean(next.igPostId);
  if (fbDone && igDone) {
    next.status = "posted";
    next.postedAt = new Date().toISOString();
  } else {
    next.status = next.fbPostId || next.igPostId ? "partial" : "failed";
    next.error = errors.join(" | ");
  }
  await savePosts([next]);
  return next;
}

export const canRetry = (p: PostItem) =>
  (p.status === "scheduled" || p.status === "failed" || p.status === "partial") && p.tries < MAX_TRIES;
