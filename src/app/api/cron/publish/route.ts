import { NextResponse } from "next/server";
import { listPosts, todayIST } from "@/lib/admin/store";
import { canRetry, publishPost } from "@/lib/admin/meta";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

// Vercel Cron calls this once a day (see vercel.json) with "Authorization: Bearer <CRON_SECRET>".
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const today = todayIST();
  const due = (await listPosts()).filter((p) => p.date === today && canRetry(p));
  const results: { id: string; status: string; error?: string }[] = [];

  for (const post of due) {
    const done = await publishPost(post);
    results.push({ id: done.id, status: done.status, error: done.error });
  }
  return NextResponse.json({ date: today, due: due.length, results });
}
