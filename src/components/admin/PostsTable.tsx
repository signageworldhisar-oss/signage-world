"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { PostItem } from "@/lib/admin/store";

const badge: Record<string, string> = {
  scheduled: "bg-blue-100 text-blue-800",
  posted: "bg-green-100 text-green-800",
  partial: "bg-amber-100 text-amber-800",
  failed: "bg-red-100 text-red-800",
  skipped: "bg-gray-200 text-gray-700",
};

export default function PostsTable({ posts, today }: { posts: PostItem[]; today: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<"upcoming" | "posted" | "skipped">("upcoming");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  const shown = posts.filter((p) =>
    tab === "posted" ? p.status === "posted" : tab === "skipped" ? p.status === "skipped"
      : ["scheduled", "partial", "failed"].includes(p.status));

  async function call(id: string, init: RequestInit, path = "") {
    setBusy(id); setMsg("");
    try {
      const res = await fetch(`/api/admin/posts/${id}${path}`, {
        ...init, headers: { "Content-Type": "application/json" },
      });
      const data = (await res.json()) as { error?: string; post?: PostItem };
      if (!res.ok) throw new Error(data.error ?? "Failed");
      if (data.post?.error) setMsg(data.post.error);
      router.refresh();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(null);
    }
  }

  const tabBtn = (t: typeof tab, label: string) => (
    <button type="button" onClick={() => setTab(t)}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold ${tab === t ? "bg-charcoal text-white" : "bg-white border border-border-light"}`}>
      {label} ({posts.filter((p) => (t === "posted" ? p.status === "posted" : t === "skipped" ? p.status === "skipped" : ["scheduled", "partial", "failed"].includes(p.status))).length})
    </button>
  );

  return (
    <div>
      <div className="flex flex-wrap gap-2">{tabBtn("upcoming", "Upcoming")}{tabBtn("posted", "Posted")}{tabBtn("skipped", "Skipped")}</div>
      {msg && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{msg}</p>}
      <div className="mt-4 space-y-3">
        {shown.length === 0 && <p className="rounded-xl border border-border-light bg-white p-6 text-sm text-muted">Nothing here yet.</p>}
        {shown.map((p) => (
          <div key={p.id} className="rounded-xl border border-border-light bg-white p-4">
            <div className="flex gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.images[0]} alt="" className="h-24 w-20 shrink-0 rounded-lg object-cover bg-surface-light" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <b className="text-sm">{p.date}{p.date === today ? " (today)" : ""}</b>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${badge[p.status]}`}>{p.status}</span>
                  {p.images.length > 1 && <span className="text-xs text-muted">carousel · {p.images.length} images</span>}
                  <span className="text-xs text-muted">
                    {p.platforms.fb ? (p.fbPostId ? "FB ✓" : "FB") : ""} {p.platforms.ig ? (p.igPostId ? "IG ✓" : "IG") : ""}
                  </span>
                </div>
                {editing === p.id ? (
                  <>
                    <textarea className="mt-2 h-28 w-full rounded-lg border border-border-light p-2 text-sm" value={draft} onChange={(e) => setDraft(e.target.value)} />
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={busy === p.id} className="rounded-lg bg-accent px-3 py-1.5 text-sm font-semibold text-white"
                        onClick={async () => { await call(p.id, { method: "PATCH", body: JSON.stringify({ caption: draft }) }); setEditing(null); }}>Save</button>
                      <button type="button" className="rounded-lg border border-border-light px-3 py-1.5 text-sm" onClick={() => setEditing(null)}>Cancel</button>
                    </div>
                  </>
                ) : (
                  <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-muted">{p.caption}</p>
                )}
                {p.error && <p className="mt-2 text-xs text-red-600">{p.error}</p>}
                {p.status !== "posted" && editing !== p.id && (
                  <div className="mt-3 flex flex-wrap gap-2 text-sm">
                    <button type="button" className="font-semibold text-accent" onClick={() => { setEditing(p.id); setDraft(p.caption); }}>Edit caption</button>
                    {p.status !== "skipped" && (
                      <button type="button" disabled={busy === p.id} className="font-semibold"
                        onClick={() => { if (confirm("Post this to Facebook and Instagram right now?")) void call(p.id, { method: "POST" }, "/publish"); }}>
                        {busy === p.id ? "Posting..." : "Post now"}
                      </button>
                    )}
                    <button type="button" className="text-muted" onClick={() => void call(p.id, { method: "PATCH", body: JSON.stringify({ skip: p.status !== "skipped" }) })}>
                      {p.status === "skipped" ? "Un-skip" : "Skip"}
                    </button>
                    <button type="button" className="text-red-600" onClick={() => { if (confirm("Delete this scheduled post?")) void call(p.id, { method: "DELETE" }); }}>Delete</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
