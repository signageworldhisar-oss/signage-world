import { NextResponse } from "next/server";
import { currentAdmin, sameOrigin } from "@/lib/admin/session";
import { listPosts, newPost, savePosts } from "@/lib/admin/store";
import { MAX_CAPTION } from "@/lib/admin/plan";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export async function GET() {
  if (!(await currentAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ posts: await listPosts() });
}

interface Incoming {
  date?: string;
  images?: string[];
  caption?: string;
  fbCaption?: string;
  platforms?: { fb?: boolean; ig?: boolean };
}

// Bulk create: the plan builder sends the whole 30-day plan in one request.
export async function POST(request: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "bad origin" }, { status: 403 });

  const { posts } = (await request.json()) as { posts?: Incoming[] };
  if (!Array.isArray(posts) || posts.length === 0 || posts.length > 120) {
    return NextResponse.json({ error: "Send between 1 and 120 posts" }, { status: 400 });
  }

  const created = [];
  for (const [i, p] of posts.entries()) {
    const where = `Post ${i + 1}`;
    if (!p.date || !DATE.test(p.date)) return NextResponse.json({ error: `${where}: bad date` }, { status: 400 });
    const images = (p.images ?? []).filter((u) => typeof u === "string" && /^(https:\/\/|\/_dev-uploads\/)/.test(u));
    if (images.length < 1 || images.length > 10) {
      return NextResponse.json({ error: `${where}: needs 1 to 10 images` }, { status: 400 });
    }
    const caption = (p.caption ?? "").trim();
    if (!caption || caption.length > MAX_CAPTION) {
      return NextResponse.json({ error: `${where}: caption must be 1 to ${MAX_CAPTION} characters` }, { status: 400 });
    }
    const fbCaption = p.fbCaption?.trim() || undefined;
    const platforms = { fb: p.platforms?.fb !== false, ig: p.platforms?.ig !== false };
    if (!platforms.fb && !platforms.ig) {
      return NextResponse.json({ error: `${where}: choose at least one platform` }, { status: 400 });
    }
    created.push(newPost({ date: p.date, images, caption, fbCaption, platforms }));
  }
  await savePosts(created);
  return NextResponse.json({ created: created.length });
}
