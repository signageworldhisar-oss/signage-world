"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { PostItem } from "@/lib/admin/store";
import { MAX_CAPTION } from "@/lib/admin/plan";
import {
  FacebookMark, IconCalendar, IconCheck, IconEdit, IconList, IconSend, IconSkip, IconTrash, IconX, InstagramMark,
  StatusPill, btn, card, field, fmtDate, relativeDay, statusColor,
} from "./ui";

type Tab = "upcoming" | "posted" | "skipped";
type Confirm = { title: string; body: string; label: string; danger?: boolean; run: () => void } | null;

const OPEN = ["scheduled", "partial", "failed"];
const inTab = (p: PostItem, t: Tab) => (t === "posted" ? p.status === "posted" : t === "skipped" ? p.status === "skipped" : OPEN.includes(p.status));

export default function PostsTable({ posts, today }: { posts: PostItem[]; today: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("upcoming");
  const [view, setView] = useState<"list" | "calendar">("list");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const shown = useMemo(() => posts.filter((p) => inTab(p, tab)), [posts, tab]);
  const count = (t: Tab) => posts.filter((p) => inTab(p, t)).length;

  async function call(id: string, init: RequestInit, path = "", okMsg?: string) {
    setBusy(id);
    try {
      const res = await fetch(`/api/admin/posts/${id}${path}`, { ...init, headers: { "Content-Type": "application/json" } });
      const data = (await res.json()) as { error?: string; post?: PostItem };
      if (!res.ok) throw new Error(data.error ?? "Something went wrong");
      if (data.post?.error) setToast({ msg: data.post.error, ok: false });
      else if (okMsg) setToast({ msg: okMsg, ok: true });
      router.refresh();
    } catch (e) {
      setToast({ msg: e instanceof Error ? e.message : "Something went wrong", ok: false });
    } finally {
      setBusy(null);
    }
  }

  // A plain render function (not a component) so typing in the editor keeps focus.
  function renderCard(p: PostItem) {
    const isEditing = editing === p.id;
    return (
      <article key={p.id} className={`${card} overflow-hidden`}>
        <div className="flex gap-3.5 p-3.5 sm:gap-4 sm:p-4">
          <div className="relative shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.images[0]} alt="" className="h-28 w-[5.6rem] rounded-xl bg-slate-100 object-cover sm:h-32 sm:w-[6.4rem]" />
            {p.images.length > 1 && (
              <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">1/{p.images.length}</span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="text-[15px] font-extrabold text-[#032250]">{fmtDate(p.date)}</span>
              <span className={`text-xs font-bold ${p.date === today ? "text-accent" : "text-slate-400"}`}>{relativeDay(p.date, today)}</span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <StatusPill status={p.status} />
              <span className="flex items-center gap-1.5 text-slate-400">
                {p.platforms.fb && <span className={`flex items-center gap-0.5 ${p.fbPostId ? "text-[#1877F2]" : ""}`}><FacebookMark />{p.fbPostId && <IconCheck className="h-3.5 w-3.5" />}</span>}
                {p.platforms.ig && <span className={`flex items-center gap-0.5 ${p.igPostId ? "text-[#E1306C]" : ""}`}><InstagramMark />{p.igPostId && <IconCheck className="h-3.5 w-3.5" />}</span>}
              </span>
            </div>
            {!isEditing && <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-slate-600">{p.caption}</p>}
          </div>
        </div>

        {isEditing && (
          <div className="border-t border-slate-100 px-3.5 pb-3.5 pt-3 sm:px-4">
            <textarea className={`${field} h-36`} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={MAX_CAPTION} />
            <div className="mt-1 text-right text-xs text-slate-400">{draft.length}/{MAX_CAPTION}</div>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
              <button type="button" className={btn.secondary} onClick={() => setEditing(null)}>Cancel</button>
              <button type="button" disabled={busy === p.id || !draft.trim()} className={btn.primary}
                onClick={async () => { await call(p.id, { method: "PATCH", body: JSON.stringify({ caption: draft }) }, "", "Caption saved"); setEditing(null); }}>
                Save caption
              </button>
            </div>
          </div>
        )}

        {p.error && (
          <p className="mx-3.5 mb-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 sm:mx-4">{p.error}</p>
        )}

        {p.status !== "posted" && !isEditing && (
          <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-2 border-t border-slate-100 bg-slate-50/60 p-3 sm:flex sm:justify-end sm:px-4">
            <button type="button" className={btn.secondary} onClick={() => { setEditing(p.id); setDraft(p.caption); }}>
              <IconEdit className="h-4 w-4" /> Edit
            </button>
            {p.status !== "skipped" ? (
              <button type="button" disabled={busy === p.id} className={btn.navy}
                onClick={() => setConfirm({
                  title: "Post right now?",
                  body: "This sends the post to Facebook and Instagram immediately.",
                  label: "Yes, post now",
                  run: () => void call(p.id, { method: "POST" }, "/publish", "Posted"),
                })}>
                <IconSend className="h-4 w-4" /> {busy === p.id ? "Posting..." : "Post now"}
              </button>
            ) : <span />}
            <button type="button" aria-label={p.status === "skipped" ? "Un-skip" : "Skip this day"} title={p.status === "skipped" ? "Un-skip" : "Skip this day"}
              className={`${btn.secondary} px-3`} onClick={() => void call(p.id, { method: "PATCH", body: JSON.stringify({ skip: p.status !== "skipped" }) }, "", p.status === "skipped" ? "Back in the schedule" : "Skipped")}>
              <IconSkip className="h-4 w-4" /> <span className="hidden sm:inline">{p.status === "skipped" ? "Un-skip" : "Skip"}</span>
            </button>
            <button type="button" aria-label="Delete" title="Delete" className={`${btn.dangerSoft} px-3`}
              onClick={() => setConfirm({
                title: "Delete this post?",
                body: "It will be removed from the schedule. This cannot be undone.",
                label: "Delete",
                danger: true,
                run: () => void call(p.id, { method: "DELETE" }, "", "Deleted"),
              })}>
              <IconTrash className="h-4 w-4" /> <span className="hidden sm:inline">Delete</span>
            </button>
          </div>
        )}
      </article>
    );
  }

  const tabBtn = (t: Tab, label: string) => (
    <button key={t} type="button" onClick={() => setTab(t)} aria-pressed={tab === t}
      className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-bold transition sm:flex-none ${tab === t ? "bg-white text-[#032250] shadow-sm" : "text-slate-500 hover:text-slate-800"}`}>
      {label}
      <span className={`rounded-full px-1.5 text-xs ${tab === t ? "bg-orange-100 text-accent" : "bg-slate-200 text-slate-600"}`}>{count(t)}</span>
    </button>
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex w-full gap-1 rounded-xl bg-slate-200/70 p-1 sm:w-auto">{tabBtn("upcoming", "Upcoming")}{tabBtn("posted", "Posted")}{tabBtn("skipped", "Skipped")}</div>
        <div className="ml-auto flex gap-1 rounded-xl bg-slate-200/70 p-1" role="group" aria-label="View">
          <button type="button" aria-pressed={view === "list"} aria-label="List view" onClick={() => setView("list")}
            className={`grid h-10 w-10 place-items-center rounded-lg ${view === "list" ? "bg-white text-[#032250] shadow-sm" : "text-slate-500"}`}><IconList className="h-5 w-5" /></button>
          <button type="button" aria-pressed={view === "calendar"} aria-label="Calendar view" onClick={() => setView("calendar")}
            className={`grid h-10 w-10 place-items-center rounded-lg ${view === "calendar" ? "bg-white text-[#032250] shadow-sm" : "text-slate-500"}`}><IconCalendar className="h-5 w-5" /></button>
        </div>
      </div>

      {view === "calendar" ? (
        <>
          <CalendarView posts={posts} today={today} picked={picked} onPick={setPicked} />
          {picked && posts.find((p) => p.id === picked) && renderCard(posts.find((p) => p.id === picked)!)}
        </>
      ) : shown.length === 0 ? (
        <div className={`${card} p-8 text-center text-sm text-slate-500`}>
          {tab === "upcoming" ? "No upcoming posts." : tab === "posted" ? "Nothing has been posted yet." : "No skipped days."}
        </div>
      ) : (
        <div className="space-y-3">{shown.map((p) => renderCard(p))}</div>
      )}

      {confirm && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-3 sm:items-center" role="dialog" aria-modal="true" aria-label={confirm.title}
          onClick={() => setConfirm(null)}>
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-extrabold text-[#032250]">{confirm.title}</h3>
            <p className="mt-1 text-sm text-slate-500">{confirm.body}</p>
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button type="button" className={btn.secondary} onClick={() => setConfirm(null)}>Cancel</button>
              <button type="button" className={confirm.danger ? btn.danger : btn.primary} onClick={() => { const run = confirm.run; setConfirm(null); run(); }}>{confirm.label}</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className={`fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-start gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-xl md:bottom-6 ${toast.ok ? "bg-emerald-600" : "bg-rose-600"}`}>
          <span className="flex-1">{toast.msg}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setToast(null)}><IconX className="h-5 w-5" /></button>
        </div>
      )}
    </section>
  );
}

function CalendarView({ posts, today, picked, onPick }: { posts: PostItem[]; today: string; picked: string | null; onPick: (id: string | null) => void }) {
  const months = useMemo(() => {
    const dates = posts.map((p) => p.date).concat(today).sort();
    const first = dates[0].slice(0, 7);
    const last = dates[dates.length - 1].slice(0, 7);
    const out: string[] = [];
    for (let [y, m] = first.split("-").map(Number); `${y}-${String(m).padStart(2, "0")}` <= last; m === 12 ? (y++, (m = 1)) : m++) {
      out.push(`${y}-${String(m).padStart(2, "0")}`);
    }
    return out;
  }, [posts, today]);
  const byDate = useMemo(() => {
    const m = new Map<string, PostItem[]>();
    for (const p of posts) m.set(p.date, [...(m.get(p.date) ?? []), p]);
    return m;
  }, [posts]);

  return (
    <div className="space-y-4">
      {months.map((ym) => {
        const [y, m] = ym.split("-").map(Number);
        const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
        const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday first
        return (
          <div key={ym} className={`${card} p-3 sm:p-4`}>
            <h3 className="mb-3 text-base font-extrabold text-[#032250]">
              {new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" })}
            </h3>
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold uppercase tracking-wide text-slate-400">
              {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => <div key={d}>{d}</div>)}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {Array.from({ length: lead }).map((_, i) => <div key={`b${i}`} />)}
              {Array.from({ length: daysIn }).map((_, i) => {
                const d = `${ym}-${String(i + 1).padStart(2, "0")}`;
                const list = byDate.get(d) ?? [];
                const p = list[0];
                return (
                  <button key={d} type="button" disabled={!p} onClick={() => onPick(picked === p?.id ? null : p?.id ?? null)}
                    aria-label={p ? `${fmtDate(d)}: ${p.status}` : fmtDate(d)}
                    className={`relative aspect-square overflow-hidden rounded-lg text-xs font-bold ${p ? "bg-slate-100 hover:ring-2 hover:ring-accent" : "bg-slate-50 text-slate-300"} ${p && picked === p.id ? "ring-2 ring-accent" : ""} ${d === today ? "outline-2 outline-offset-1 outline-accent" : ""}`}>
                    {p && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.images[0]} alt="" className="absolute inset-0 h-full w-full object-cover" />}
                    <span className={`absolute left-1 top-1 rounded px-1 leading-4 ${p ? "bg-black/60 text-white" : ""}`}>{i + 1}</span>
                    {p && <span className={`absolute inset-x-0 bottom-0 h-1.5 ${statusColor(p.status)}`} />}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 text-xs text-slate-500">
        {(["scheduled", "posted", "partial", "failed", "skipped"] as const).map((s) => (
          <span key={s} className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${statusColor(s)}`} />{s}</span>
        ))}
      </div>
    </div>
  );
}
