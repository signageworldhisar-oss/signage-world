"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import JSZip from "jszip";
import {
  AI_PROMPT, IG_MAX_RATIO, IG_MIN_RATIO, MAX_CAPTION,
  addDays, dayFromFilename, naturalCompare, parseCaptions,
} from "@/lib/admin/plan";

interface Img {
  id: string;
  name: string;
  day: number | null;
  blob: Blob;
  preview: string;
  cropped: boolean;
}
interface Edit { caption?: string; fbCaption?: string; date?: string; fb?: boolean; ig?: boolean; removed?: boolean }

const IMG_EXT = /\.(jpe?g|png|webp|gif|bmp)$/i;

function todayIST(): string {
  return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Convert any image to a JPEG (max 1080 wide) and crop it into Instagram's allowed ratio. */
async function toJpeg(file: File): Promise<{ blob: Blob; cropped: boolean }> {
  const bmp = await createImageBitmap(file);
  let sx = 0, sy = 0, sw = bmp.width, sh = bmp.height;
  let cropped = false;
  const ratio = sw / sh;
  if (ratio < IG_MIN_RATIO) { sh = Math.round(sw / IG_MIN_RATIO); sy = Math.round((bmp.height - sh) / 2); cropped = true; }
  else if (ratio > IG_MAX_RATIO) { sw = Math.round(sh * IG_MAX_RATIO); sx = Math.round((bmp.width - sw) / 2); cropped = true; }
  const scale = Math.min(1, 1080 / sw);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // PNG transparency becomes white
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bmp, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.9));
  if (!blob) throw new Error(`Could not convert ${file.name}`);
  return { blob, cropped };
}

export default function PlanBuilder() {
  const router = useRouter();
  const [startDate, setStartDate] = useState(() => addDays(todayIST(), 1));
  const [images, setImages] = useState<Img[]>([]);
  const [captionsText, setCaptionsText] = useState("");
  const [assign, setAssign] = useState<Record<string, number>>({});
  const [edits, setEdits] = useState<Record<number, Edit>>({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);

  async function addFiles(list: File[]) {
    setError("");
    setBusy("Reading files...");
    try {
      const files: File[] = [];
      for (const f of list) {
        if (/\.zip$/i.test(f.name)) {
          const zip = await JSZip.loadAsync(f);
          for (const entry of Object.values(zip.files)) {
            if (entry.dir || /(^|\/)(__MACOSX|\.)/.test(entry.name)) continue;
            const name = entry.name.split("/").pop()!;
            if (IMG_EXT.test(name) || /\.(md|txt)$/i.test(name)) {
              files.push(new File([await entry.async("blob")], name));
            }
          }
        } else if (!/(^\.|\.DS_Store)/.test(f.name)) {
          files.push(f);
        }
      }
      const next: Img[] = [];
      let text = "";
      for (const f of files) {
        if (/\.(md|txt)$/i.test(f.name)) { text += (text ? "\n\n" : "") + (await f.text()); continue; }
        if (!IMG_EXT.test(f.name)) continue;
        setBusy(`Converting ${f.name}...`);
        const { blob, cropped } = await toJpeg(f);
        next.push({
          id: crypto.randomUUID(), name: f.name, day: dayFromFilename(f.name),
          blob, preview: URL.createObjectURL(blob), cropped,
        });
      }
      if (text) setCaptionsText((t) => (t ? `${t}\n\n${text}` : text));
      setImages((prev) => [...prev, ...next].sort((a, b) => naturalCompare(a.name, b.name)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read the files");
    } finally {
      setBusy("");
    }
  }

  const parsed = useMemo(() => parseCaptions(captionsText), [captionsText]);

  const rows = useMemo(() => {
    const byDay = new Map<number, { images: Img[]; caption: string; fbCaption?: string }>();
    const ensure = (d: number) => {
      if (!byDay.has(d)) byDay.set(d, { images: [], caption: "" });
      return byDay.get(d)!;
    };
    for (const img of images) {
      const d = assign[img.id] ?? img.day;
      if (d) ensure(d).images.push(img);
    }
    for (const c of parsed) { const r = ensure(c.day); r.caption = c.caption; r.fbCaption = c.fbCaption; }
    return [...byDay.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([day, r]) => {
        const e = edits[day] ?? {};
        return {
          day,
          images: r.images,
          caption: e.caption ?? r.caption,
          fbCaption: e.fbCaption ?? r.fbCaption ?? "",
          date: e.date ?? addDays(startDate, day - 1),
          fb: e.fb !== false,
          ig: e.ig !== false,
          removed: e.removed === true,
        };
      });
  }, [images, parsed, assign, edits, startDate]);

  const unmatched = images.filter((i) => !(assign[i.id] ?? i.day));
  const active = rows.filter((r) => !r.removed);
  const today = todayIST();
  const problems = active.flatMap((r) => {
    const p: string[] = [];
    if (r.images.length === 0) p.push(`Day ${r.day}: no image`);
    if (!r.caption.trim()) p.push(`Day ${r.day}: no caption`);
    if (r.caption.length > MAX_CAPTION) p.push(`Day ${r.day}: caption too long`);
    if (r.images.length > 10) p.push(`Day ${r.day}: more than 10 images`);
    if (!r.fb && !r.ig) p.push(`Day ${r.day}: pick Facebook or Instagram`);
    return p;
  });
  const pastCount = active.filter((r) => r.date < today).length;
  const canSubmit = active.length > 0 && problems.length === 0 && !busy && !progress;

  const setEdit = (day: number, patch: Edit) => setEdits((p) => ({ ...p, [day]: { ...p[day], ...patch } }));

  async function submit() {
    setError("");
    try {
      const used = active.flatMap((r) => r.images);
      const urlOf = new Map<string, string>();
      setProgress({ done: 0, total: used.length });
      let done = 0;
      const queue = [...used];
      async function worker() {
        for (let img = queue.shift(); img; img = queue.shift()) {
          const res = await fetch(`/api/admin/upload?name=${encodeURIComponent(img.name)}`, {
            method: "POST", headers: { "Content-Type": "image/jpeg" }, body: img.blob,
          });
          const data = (await res.json()) as { url?: string; error?: string };
          if (!res.ok || !data.url) throw new Error(`${img.name}: ${data.error ?? "upload failed"}`);
          urlOf.set(img.id, data.url);
          setProgress({ done: ++done, total: used.length });
        }
      }
      await Promise.all([worker(), worker(), worker()]);

      const res = await fetch("/api/admin/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          posts: active.map((r) => ({
            date: r.date,
            images: r.images.map((i) => urlOf.get(i.id)),
            caption: r.caption,
            fbCaption: r.fbCaption.trim() || undefined,
            platforms: { fb: r.fb, ig: r.ig },
          })),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not save the plan");
      router.push("/admin?saved=1");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
      setProgress(null);
    }
  }

  const card = "rounded-2xl border border-border-light bg-white p-5 sm:p-6";
  const label = "text-sm font-semibold text-charcoal";
  const input = "w-full rounded-lg border border-border-light px-3 py-2 text-sm focus:border-accent focus:outline-none";

  return (
    <div className="space-y-6">
      <section className={card}>
        <h2 className="text-lg font-bold">1. When does Day 1 go out?</h2>
        <p className="mt-1 text-sm text-muted">Every post goes out around 7 PM India time on its day.</p>
        <input type="date" className={`${input} mt-3 max-w-xs`} value={startDate} min={today}
          onChange={(e) => setStartDate(e.target.value)} />
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold">2. Add the images</h2>
        <p className="mt-1 text-sm text-muted">
          Name each file by day: <code>day-01.jpg</code>, <code>day-02.png</code>. For a carousel use
          <code> day-03-1.jpg</code>, <code>day-03-2.jpg</code>. PNG, JPG and WebP all work; they are converted
          and cropped to a size Instagram accepts. You can also add one .zip with everything inside.
        </p>
        <div
          className="mt-4 flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-border-light bg-surface-light p-6 text-center"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); void addFiles([...e.dataTransfer.files]); }}
        >
          <p className="text-sm text-muted">Drag files, a folder or a zip here, or choose:</p>
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="rounded-lg bg-charcoal px-4 py-2 text-sm font-semibold text-white" onClick={() => fileRef.current?.click()}>Choose files or zip</button>
            <button type="button" className="rounded-lg border border-charcoal px-4 py-2 text-sm font-semibold" onClick={() => folderRef.current?.click()}>Choose a folder</button>
          </div>
          <input ref={fileRef} type="file" multiple hidden accept="image/*,.zip,.md,.txt"
            onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
          <input ref={folderRef} type="file" multiple hidden
            {...({ webkitdirectory: "" } as Record<string, string>)}
            onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
        </div>
        {busy && <p className="mt-3 text-sm text-muted">{busy}</p>}
        {images.length > 0 && <p className="mt-3 text-sm"><b>{images.length}</b> images ready.</p>}
        {unmatched.length > 0 && (
          <div className="mt-4 rounded-lg bg-amber-50 p-3 text-sm">
            <p className="font-semibold">These files have no day in their name. Set the day:</p>
            <ul className="mt-2 space-y-2">
              {unmatched.map((i) => (
                <li key={i.id} className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.preview} alt="" className="h-10 w-10 rounded object-cover" />
                  <span className="flex-1 truncate">{i.name}</span>
                  <input type="number" min={1} max={120} placeholder="Day" className={`${input} w-20`}
                    onChange={(e) => setAssign((p) => ({ ...p, [i.id]: parseInt(e.target.value, 10) || 0 }))} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold">3. Add the captions</h2>
        <p className="mt-1 text-sm text-muted">
          One block per day, starting with <code>## Day 1</code>. Upload a .md file (or include it in the zip), or paste below.
          Use <code>IG:</code> and <code>FB:</code> lines if a day needs different text per platform.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className="rounded-lg border border-charcoal px-3 py-1.5 text-sm font-semibold"
            onClick={async () => { await navigator.clipboard.writeText(AI_PROMPT); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
            {copied ? "Copied" : "Copy the AI prompt (for Claude / ChatGPT)"}
          </button>
        </div>
        <textarea className={`${input} mt-3 h-48 font-mono`} value={captionsText} placeholder={"## Day 1\nYour caption here.\n#SignageWorld #Hisar\n\n## Day 2\n..."}
          onChange={(e) => setCaptionsText(e.target.value)} />
        <p className="mt-2 text-sm text-muted">{parsed.length} day(s) with captions found.</p>
      </section>

      <section className={card}>
        <h2 className="text-lg font-bold">4. Check the plan</h2>
        {rows.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Add images and captions above, and the days will appear here.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {rows.map((r) => (
              <div key={r.day} className={`rounded-xl border border-border-light p-4 ${r.removed ? "opacity-40" : ""}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="rounded-full bg-charcoal px-3 py-1 text-xs font-bold text-white">Day {r.day}</span>
                  <input type="date" className={`${input} w-auto`} value={r.date} onChange={(e) => setEdit(r.day, { date: e.target.value })} />
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={r.fb} onChange={(e) => setEdit(r.day, { fb: e.target.checked })} /> Facebook</label>
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={r.ig} onChange={(e) => setEdit(r.day, { ig: e.target.checked })} /> Instagram</label>
                  <button type="button" className="ml-auto text-sm text-red-600" onClick={() => setEdit(r.day, { removed: !r.removed })}>{r.removed ? "Restore" : "Remove day"}</button>
                </div>
                <div className="mt-3 flex gap-2 overflow-x-auto">
                  {r.images.length === 0 && <span className="text-sm text-red-600">No image for this day</span>}
                  {r.images.map((i) => (
                    <div key={i.id} className="relative shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={i.preview} alt={i.name} className="h-24 w-20 rounded-lg object-cover" />
                      {i.cropped && <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-[10px] text-white">cropped</span>}
                    </div>
                  ))}
                </div>
                <textarea className={`${input} mt-3 h-24`} value={r.caption} disabled={r.removed} onChange={(e) => setEdit(r.day, { caption: e.target.value })} />
                <div className="mt-1 text-right text-xs text-muted">{r.caption.length}/{MAX_CAPTION}</div>
                {r.date < today && !r.removed && <p className="text-xs text-red-600">This date is in the past. It will not be posted.</p>}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className={card}>
        {problems.length > 0 && (
          <ul className="mb-3 list-disc pl-5 text-sm text-red-600">{problems.slice(0, 8).map((p) => <li key={p}>{p}</li>)}</ul>
        )}
        {pastCount > 0 && <p className="mb-3 text-sm text-amber-700">{pastCount} day(s) are in the past and will be skipped by the daily job.</p>}
        {error && <p className="mb-3 text-sm font-semibold text-red-600">{error}</p>}
        {progress && (
          <div className="mb-3">
            <div className="h-2 overflow-hidden rounded bg-border-light"><div className="h-2 bg-accent" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} /></div>
            <p className="mt-1 text-sm text-muted">Uploading images {progress.done} of {progress.total}...</p>
          </div>
        )}
        <button type="button" disabled={!canSubmit} onClick={() => void submit()}
          className="rounded-lg bg-accent px-6 py-3 font-bold text-white hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40">
          Schedule {active.length} day{active.length === 1 ? "" : "s"}
        </button>
        <p className="mt-2 text-xs text-muted">Nothing is posted now. Each day goes out automatically around 7 PM India time.</p>
      </section>
    </div>
  );
}
