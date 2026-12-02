import Link from "next/link";
import { requireAdmin } from "@/lib/admin/session";
import { listPosts, todayIST } from "@/lib/admin/store";
import PostsTable from "@/components/admin/PostsTable";

export const dynamic = "force-dynamic";

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string }>;
}) {
  await requireAdmin();
  const { saved } = await searchParams;
  const posts = await listPosts();
  const today = todayIST();
  const upcoming = posts.filter((p) => ["scheduled", "partial", "failed"].includes(p.status) && p.date >= today);
  const failed = posts.filter((p) => p.status === "failed" || p.status === "partial");
  const nextDay = upcoming[0]?.date;
  const lastDay = upcoming[upcoming.length - 1]?.date;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold">Social media schedule</h1>
          <p className="text-sm text-muted">Facebook and Instagram, posted automatically around 7 PM India time.</p>
        </div>
        <Link href="/admin/plan" className="rounded-lg bg-accent px-5 py-2.5 font-bold text-white hover:bg-accent-hover">
          + Upload a new plan
        </Link>
      </div>

      {saved && <p className="rounded-lg bg-green-50 p-3 text-sm font-semibold text-green-800">Plan saved. The days will post automatically.</p>}

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border-light bg-white p-4"><div className="text-2xl font-extrabold">{upcoming.length}</div><div className="text-sm text-muted">days scheduled{nextDay ? ` (${nextDay} to ${lastDay})` : ""}</div></div>
        <div className="rounded-xl border border-border-light bg-white p-4"><div className="text-2xl font-extrabold">{posts.filter((p) => p.status === "posted").length}</div><div className="text-sm text-muted">posted so far</div></div>
        <div className={`rounded-xl border p-4 ${failed.length ? "border-red-300 bg-red-50" : "border-border-light bg-white"}`}><div className="text-2xl font-extrabold">{failed.length}</div><div className="text-sm text-muted">need attention</div></div>
      </div>

      {upcoming.length > 0 && upcoming.length < 7 && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Only {upcoming.length} day(s) left in the schedule. Upload the next plan soon.</p>
      )}

      <PostsTable posts={posts} today={today} />
    </div>
  );
}
