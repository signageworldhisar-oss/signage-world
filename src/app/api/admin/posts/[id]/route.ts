import { NextResponse } from "next/server";
import { currentAdmin, sameOrigin } from "@/lib/admin/session";
import { deletePost, getPost, savePosts, type PostItem } from "@/lib/admin/store";
import { MAX_CAPTION } from "@/lib/admin/plan";

type Ctx = { params: Promise<{ id: string }> };

async function guard(request: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "bad origin" }, { status: 403 });
  return null;
}

export async function PATCH(request: Request, { params }: Ctx) {
  const denied = await guard(request);
  if (denied) return denied;
  const { id } = await params;
  const post = await getPost(id);
  if (!post) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (post.status === "posted") return NextResponse.json({ error: "Already posted, cannot edit" }, { status: 409 });

  const b = (await request.json()) as Partial<PostItem> & { skip?: boolean };
  const next: PostItem = { ...post };
  if (typeof b.caption === "string") {
    const c = b.caption.trim();
    if (!c || c.length > MAX_CAPTION) return NextResponse.json({ error: "Bad caption length" }, { status: 400 });
    next.caption = c;
  }
  if (typeof b.fbCaption === "string") next.fbCaption = b.fbCaption.trim() || undefined;
  if (typeof b.date === "string") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(b.date)) return NextResponse.json({ error: "Bad date" }, { status: 400 });
    next.date = b.date;
  }
  if (b.platforms) next.platforms = { fb: b.platforms.fb !== false, ig: b.platforms.ig !== false };
  if (b.skip === true) next.status = "skipped";
  if (b.skip === false && next.status === "skipped") next.status = "scheduled";
  // Re-schedule a failed post: reset the counter so the daily job tries again.
  if (b.skip === false || b.date) next.tries = 0;
  await savePosts([next]);
  return NextResponse.json({ post: next });
}

export async function DELETE(request: Request, { params }: Ctx) {
  const denied = await guard(request);
  if (denied) return denied;
  const { id } = await params;
  await deletePost(id);
  return NextResponse.json({ ok: true });
}
