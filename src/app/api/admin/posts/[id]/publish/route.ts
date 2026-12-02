import { NextResponse } from "next/server";
import { currentAdmin, sameOrigin } from "@/lib/admin/session";
import { getPost } from "@/lib/admin/store";
import { publishPost } from "@/lib/admin/meta";

export const maxDuration = 60;

// "Post now" button: publishes this post immediately (skips platforms that already succeeded).
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "bad origin" }, { status: 403 });
  const { id } = await params;
  const post = await getPost(id);
  if (!post) return NextResponse.json({ error: "not found" }, { status: 404 });
  if (post.status === "posted") return NextResponse.json({ error: "Already posted" }, { status: 409 });
  return NextResponse.json({ post: await publishPost(post) });
}
