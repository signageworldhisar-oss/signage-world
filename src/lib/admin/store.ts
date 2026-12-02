import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";

export type PostStatus = "scheduled" | "posted" | "partial" | "failed" | "skipped";

export interface PostItem {
  id: string;
  /** Day to publish, YYYY-MM-DD in India time. */
  date: string;
  /** Public JPEG URLs. One = single image post, several = carousel. */
  images: string[];
  /** Instagram caption (and Facebook caption unless fbCaption is set). */
  caption: string;
  fbCaption?: string;
  platforms: { fb: boolean; ig: boolean };
  status: PostStatus;
  fbPostId?: string;
  igPostId?: string;
  error?: string;
  tries: number;
  postedAt?: string;
  createdAt: string;
}

const KEY = "sw:posts";

function redisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  return url && token ? { url, token } : null;
}

async function redis(cmd: (string | number)[]): Promise<unknown> {
  const cfg = redisConfig()!;
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
  });
  const data = (await res.json()) as { result?: unknown; error?: string };
  if (!res.ok || data.error) throw new Error(`Redis error: ${data.error ?? res.status}`);
  return data.result;
}

// ---- local development fallback (a JSON file) ----
const LOCAL_FILE = path.join(process.cwd(), ".data", "posts.json");

function useLocalFile(): boolean {
  if (redisConfig()) return false;
  if (process.env.NODE_ENV === "production") {
    throw new Error("Storage is not configured: connect an Upstash Redis store to this project.");
  }
  return true;
}

async function readLocal(): Promise<Record<string, PostItem>> {
  try {
    return JSON.parse(await fs.readFile(LOCAL_FILE, "utf8")) as Record<string, PostItem>;
  } catch {
    return {};
  }
}

async function writeLocal(all: Record<string, PostItem>): Promise<void> {
  await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
  await fs.writeFile(LOCAL_FILE, JSON.stringify(all, null, 2));
}

// ---- public API ----
export async function listPosts(): Promise<PostItem[]> {
  let all: PostItem[];
  if (useLocalFile()) {
    all = Object.values(await readLocal());
  } else {
    const raw = (await redis(["HGETALL", KEY])) as string[] | Record<string, string> | null;
    const values = Array.isArray(raw) ? raw.filter((_, i) => i % 2 === 1) : Object.values(raw ?? {});
    all = values.map((v) => JSON.parse(v) as PostItem);
  }
  return all.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
}

export async function getPost(id: string): Promise<PostItem | null> {
  if (useLocalFile()) return (await readLocal())[id] ?? null;
  const raw = (await redis(["HGET", KEY, id])) as string | null;
  return raw ? (JSON.parse(raw) as PostItem) : null;
}

export async function savePosts(posts: PostItem[]): Promise<void> {
  if (!posts.length) return;
  if (useLocalFile()) {
    const all = await readLocal();
    for (const p of posts) all[p.id] = p;
    await writeLocal(all);
    return;
  }
  const args: string[] = [];
  for (const p of posts) args.push(p.id, JSON.stringify(p));
  await redis(["HSET", KEY, ...args]);
}

export async function deletePost(id: string): Promise<void> {
  if (useLocalFile()) {
    const all = await readLocal();
    delete all[id];
    await writeLocal(all);
    return;
  }
  await redis(["HDEL", KEY, id]);
}

export function newPost(input: Pick<PostItem, "date" | "images" | "caption"> & Partial<PostItem>): PostItem {
  return {
    id: randomUUID(),
    platforms: { fb: true, ig: true },
    status: "scheduled",
    tries: 0,
    createdAt: new Date().toISOString(),
    ...input,
  };
}

/** Today's date in India time, YYYY-MM-DD. */
export function todayIST(): string {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}
