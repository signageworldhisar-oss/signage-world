import Link from "next/link";
import { requireAdmin } from "@/lib/admin/session";
import { listPosts, todayIST } from "@/lib/admin/store";
import PostsTable from "@/components/admin/PostsTable";
import { IconAlert, IconCalendar, IconCheck, IconClock, IconPlus, StatusPill, btn, card, fmtDate, relativeDay } from "@/components/admin/ui";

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
  const open = ["scheduled", "partial", "failed"];
  const upcoming = posts.filter((p) => open.includes(p.status) && p.date >= today);
  const needAttention = posts.filter((p) => p.status === "failed" || p.status === "partial");
  const posted = posts.filter((p) => p.status === "posted");
  const next = upcoming[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-[#032250] sm:text-3xl">Social media schedule</h1>
          <p className="mt-1 text-sm text-slate-500">Facebook and Instagram, posted automatically around 7 PM India time.</p>
        </div>
        <Link href="/admin/plan" className={`${btn.primary} hidden sm:inline-flex`}>
          <IconPlus className="h-4 w-4" /> Upload a new plan
        </Link>
      </div>

      {saved && (
        <div role="status" className="flex items-start gap-3 rounded-2xl bg-emerald-50 p-4 text-sm font-semibold text-emerald-800 ring-1 ring-inset ring-emerald-200">
          <IconCheck className="mt-0.5 h-5 w-5 shrink-0" />
          Plan saved. Each day will post automatically. You do not need to do anything else.
        </div>
      )}

      {next ? (
        <section className="overflow-hidden rounded-3xl bg-[#032250] bg-[radial-gradient(ellipse_at_top_right,rgba(250,94,2,0.4),transparent_60%)] p-4 text-white shadow-lg shadow-[#032250]/25 sm:p-5">
          <div className="text-xs font-bold uppercase tracking-widest text-orange-200">Next post</div>
          <div className="mt-3 flex gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={next.images[0]} alt="" className="h-28 w-[5.6rem] shrink-0 rounded-xl bg-white/10 object-cover ring-2 ring-white/20 sm:h-32 sm:w-[6.4rem]" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-lg font-extrabold">{relativeDay(next.date, today)}</span>
                <span className="text-sm text-white/70">{fmtDate(next.date)} · ~7 PM</span>
              </div>
              <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-white/85">{next.caption}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusPill status={next.status} />
                {next.images.length > 1 && <span className="rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold">Carousel · {next.images.length}</span>}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className={`${card} flex flex-col items-center gap-3 p-8 text-center`}>
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-orange-50 text-accent"><IconCalendar className="h-7 w-7" /></span>
          <h2 className="text-lg font-extrabold text-[#032250]">Nothing is scheduled</h2>
          <p className="max-w-sm text-sm text-slate-500">Upload a plan with a folder of pictures and captions. It takes a few minutes for a whole month.</p>
          <Link href="/admin/plan" className={btn.primary}><IconPlus className="h-4 w-4" /> Upload a new plan</Link>
        </section>
      )}

      <div className="grid grid-cols-3 gap-3">
        <Stat icon={<IconClock className="h-5 w-5" />} tone="sky" value={upcoming.length} label="Scheduled" />
        <Stat icon={<IconCheck className="h-5 w-5" />} tone="emerald" value={posted.length} label="Posted" />
        <Stat icon={<IconAlert className="h-5 w-5" />} tone={needAttention.length ? "rose" : "slate"} value={needAttention.length} label="Need attention" />
      </div>

      {upcoming.length > 0 && upcoming.length < 7 && (
        <div role="status" className="flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
          <IconAlert className="mt-0.5 h-5 w-5 shrink-0" />
          <span><b>Only {upcoming.length} day{upcoming.length === 1 ? "" : "s"} left.</b> Upload the next plan soon so posting does not stop.</span>
        </div>
      )}

      <PostsTable posts={posts} today={today} />
    </div>
  );
}

const tones = {
  sky: "bg-sky-50 text-sky-600",
  emerald: "bg-emerald-50 text-emerald-600",
  rose: "bg-rose-50 text-rose-600",
  slate: "bg-slate-100 text-slate-500",
} as const;

function Stat({ icon, tone, value, label }: { icon: React.ReactNode; tone: keyof typeof tones; value: number; label: string }) {
  return (
    <div className={`${card} p-3 sm:p-4`}>
      <span className={`grid h-9 w-9 place-items-center rounded-xl ${tones[tone]}`}>{icon}</span>
      <div className="mt-2 text-2xl font-extrabold text-[#032250] sm:text-3xl">{value}</div>
      <div className="text-xs font-semibold text-slate-500 sm:text-sm">{label}</div>
    </div>
  );
}
