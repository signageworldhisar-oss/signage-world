"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import JSZip from "jszip";
import {
  AI_PROMPT, IG_MAX_RATIO, IG_MIN_RATIO, MAX_CAPTION,
  addDays, dayFromFilename, naturalCompare, parseCaptions,
} from "@/lib/admin/plan";
import {
  FacebookMark, IconAlert, IconCalendar, IconCheck, IconCopy, IconImage, IconSparkle, IconTrash, IconUpload, IconX,
  InstagramMark, btn, card, field, fmtDate,
} from "./ui";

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
const EXAMPLE = `## Day 1
Hisar's own signs, made in our workshop.
WhatsApp us: 82955 67765
#SignageWorld #Hisar #SignBoard

## Day 2
Your shop should shine after dark too. 🌙
#LEDSignBoard #Hisar`;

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

function Section({ n, title, hint, done, children }: { n: number; title: string; hint?: string; done: boolean; children: React.ReactNode }) {
  return (
    <section className={`${card} p-4 sm:p-6`}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-extrabold ${done ? "bg-emerald-500 text-white" : "bg-[#032250] text-white"}`}>
          {done ? <IconCheck className="h-4 w-4" /> : n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold text-[#032250]">{title}</h2>
          {hint && <p className="mt-0.5 text-sm text-slate-500">{hint}</p>}
        </div>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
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
  const [dragOver, setDragOver] = useState(false);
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
      let n = 0;
      const total = files.filter((f) => IMG_EXT.test(f.name)).length;
      for (const f of files) {
        if (/\.(md|txt)$/i.test(f.name)) { text += (text ? "\n\n" : "") + (await f.text()); continue; }
        if (!IMG_EXT.test(f.name)) continue;
        setBusy(`Preparing pictures ${++n} of ${total}...`);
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
    if (r.images.length === 0) p.push(`Day ${r.day} has no picture`);
    if (!r.caption.trim()) p.push(`Day ${r.day} has no caption`);
    if (r.caption.length > MAX_CAPTION) p.push(`Day ${r.day} caption is too long`);
    if (r.images.length > 10) p.push(`Day ${r.day} has more than 10 pictures`);
    if (!r.fb && !r.ig) p.push(`Day ${r.day}: choose Facebook or Instagram`);
    return p;
  });
  const pastCount = active.filter((r) => r.date < today).length;
  const canSubmit = active.length > 0 && problems.length === 0 && !busy && !progress;
  const dates = active.map((r) => r.date).sort();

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

  return (
    <div className="space-y-5">
      <Section n={1} title="When does Day 1 go out?" hint="Every day's post is sent around 7 PM India time." done={Boolean(startDate)}>
        <div className="flex flex-wrap items-center gap-3">
          <input type="date" aria-label="Day 1 date" className={`${field} max-w-[14rem]`} value={startDate} min={today} onChange={(e) => setStartDate(e.target.value)} />
          <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-600"><IconCalendar className="h-4 w-4" /> {fmtDate(startDate)}</span>
        </div>
      </Section>

      <Section n={2} title="Add the pictures" done={images.length > 0}
        hint="Name each file with its day: day-01.jpg, day-02.png. For several pictures in one post: day-03-1.jpg, day-03-2.jpg.">
        <div
          className={`flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition sm:p-8 ${dragOver ? "border-accent bg-orange-50" : "border-slate-300 bg-slate-50"}`}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); void addFiles([...e.dataTransfer.files]); }}
        >
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white text-accent shadow-sm"><IconUpload className="h-7 w-7" /></span>
          <p className="text-sm font-semibold text-slate-700">Drop pictures, a folder or a zip file here</p>
          <div className="grid w-full max-w-sm gap-2 sm:grid-cols-2">
            <button type="button" className={btn.navy} onClick={() => fileRef.current?.click()}><IconImage className="h-4 w-4" /> Choose pictures or zip</button>
            <button type="button" className={btn.secondary} onClick={() => folderRef.current?.click()}>Choose a folder</button>
          </div>
          <p className="text-xs text-slate-500">PNG, JPG or WebP. They are converted and cropped to a size Instagram accepts.</p>
          <input ref={fileRef} type="file" multiple hidden accept="image/*,.zip,.md,.txt"
            onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
          <input ref={folderRef} type="file" multiple hidden
            {...({ webkitdirectory: "" } as Record<string, string>)}
            onChange={(e) => { void addFiles([...(e.target.files ?? [])]); e.target.value = ""; }} />
        </div>

        {busy && <p role="status" className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-600"><span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-accent" />{busy}</p>}

        {images.length > 0 && (
          <div className="mt-4">
            <p className="text-sm font-bold text-slate-700">{images.length} picture{images.length === 1 ? "" : "s"} ready</p>
            <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
              {images.slice(0, 24).map((i) => (
                <div key={i.id} className="relative shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.preview} alt={i.name} className="h-16 w-14 rounded-lg bg-slate-100 object-cover" />
                  {i.cropped && <span className="absolute inset-x-0 bottom-0 rounded-b-lg bg-black/70 text-center text-[9px] font-bold text-white">cropped</span>}
                </div>
              ))}
              {images.length > 24 && <div className="grid h-16 w-14 shrink-0 place-items-center rounded-lg bg-slate-100 text-xs font-bold text-slate-500">+{images.length - 24}</div>}
            </div>
          </div>
        )}

        {unmatched.length > 0 && (
          <div className="mt-4 rounded-2xl bg-amber-50 p-4 ring-1 ring-inset ring-amber-200">
            <p className="flex items-center gap-2 text-sm font-bold text-amber-900"><IconAlert className="h-4 w-4" /> These pictures have no day in the file name. Type the day number:</p>
            <ul className="mt-3 space-y-2">
              {unmatched.map((i) => (
                <li key={i.id} className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={i.preview} alt="" className="h-12 w-10 rounded-lg object-cover" />
                  <span className="min-w-0 flex-1 truncate text-sm">{i.name}</span>
                  <input type="number" inputMode="numeric" min={1} max={120} placeholder="Day" aria-label={`Day for ${i.name}`} className={`${field} !w-20`}
                    onChange={(e) => setAssign((p) => ({ ...p, [i.id]: parseInt(e.target.value, 10) || 0 }))} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>

      <Section n={3} title="Add the captions" done={parsed.length > 0}
        hint="One block per day, starting with “## Day 1”. Paste below, or upload a .md or .txt file (or put it inside the zip).">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn.secondary}
            onClick={async () => { await navigator.clipboard.writeText(AI_PROMPT); setCopied(true); setTimeout(() => setCopied(false), 2500); }}>
            {copied ? <><IconCheck className="h-4 w-4 text-emerald-600" /> Copied. Paste it in ChatGPT or Claude</> : <><IconSparkle className="h-4 w-4 text-accent" /> Copy the AI prompt</>}
          </button>
          {!captionsText && (
            <button type="button" className={btn.ghost} onClick={() => setCaptionsText(EXAMPLE)}><IconCopy className="h-4 w-4" /> Show an example</button>
          )}
        </div>
        <textarea className={`${field} mt-3 h-52 font-mono`} value={captionsText} aria-label="Captions"
          placeholder={"## Day 1\nYour caption here.\n#SignageWorld #Hisar\n\n## Day 2\n..."}
          onChange={(e) => setCaptionsText(e.target.value)} />
        <p className="mt-2 text-sm text-slate-500"><b className="text-slate-700">{parsed.length}</b> day{parsed.length === 1 ? "" : "s"} with captions found.
          Use <code className="rounded bg-slate-100 px-1">IG:</code> and <code className="rounded bg-slate-100 px-1">FB:</code> lines for different text per platform.</p>
      </Section>

      <Section n={4} title="Check the plan" done={active.length > 0 && problems.length === 0}
        hint="Change a date, caption or platform if needed. Nothing is posted until you press Schedule.">
        {rows.length === 0 ? (
          <div className="rounded-2xl bg-slate-50 p-8 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-slate-400 shadow-sm"><IconCalendar className="h-6 w-6" /></span>
            <p className="mt-3 text-sm text-slate-500">Add pictures and captions above. Your days will appear here.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {rows.map((r) => {
              const bad = !r.removed && (r.images.length === 0 || !r.caption.trim());
              return (
                <div key={r.day} className={`rounded-2xl border p-3.5 sm:p-4 ${r.removed ? "border-slate-200 opacity-50" : bad ? "border-rose-300 bg-rose-50/40" : "border-slate-200"}`}>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="rounded-full bg-[#032250] px-3 py-1 text-xs font-extrabold text-white">Day {r.day}</span>
                    <input type="date" aria-label={`Date for day ${r.day}`} className={`${field} !w-auto !py-1.5`} value={r.date} onChange={(e) => setEdit(r.day, { date: e.target.value })} />
                    <div className="flex gap-1.5">
                      <button type="button" aria-pressed={r.fb} onClick={() => setEdit(r.day, { fb: !r.fb })}
                        className={`flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${r.fb ? "bg-[#1877F2] text-white" : "border border-slate-200 bg-white text-slate-400"}`}>
                        <FacebookMark /> Facebook
                      </button>
                      <button type="button" aria-pressed={r.ig} onClick={() => setEdit(r.day, { ig: !r.ig })}
                        className={`flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition ${r.ig ? "bg-gradient-to-r from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white" : "border border-slate-200 bg-white text-slate-400"}`}>
                        <InstagramMark /> Instagram
                      </button>
                    </div>
                    <button type="button" onClick={() => setEdit(r.day, { removed: !r.removed })}
                      className={`ml-auto flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold ${r.removed ? "text-accent" : "text-rose-600 hover:bg-rose-50"}`}>
                      {r.removed ? "Restore" : <><IconTrash className="h-4 w-4" /> Remove</>}
                    </button>
                  </div>

                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {r.images.length === 0 && <span className="flex items-center gap-1.5 text-sm font-semibold text-rose-600"><IconAlert className="h-4 w-4" /> No picture for this day</span>}
                    {r.images.map((i) => (
                      <div key={i.id} className="relative shrink-0">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={i.preview} alt={i.name} className="h-28 w-[5.6rem] rounded-xl bg-slate-100 object-cover" />
                        {i.cropped && <span className="absolute bottom-1.5 left-1.5 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold text-white">cropped</span>}
                      </div>
                    ))}
                  </div>

                  <textarea className={`${field} mt-3 h-28`} value={r.caption} disabled={r.removed} aria-label={`Caption for day ${r.day}`}
                    onChange={(e) => setEdit(r.day, { caption: e.target.value })} />
                  <div className={`mt-1 text-right text-xs ${r.caption.length > MAX_CAPTION - 100 ? "font-bold text-rose-600" : "text-slate-400"}`}>{r.caption.length}/{MAX_CAPTION}</div>

                  {!r.removed && (
                    <details open={Boolean(r.fbCaption)} className="mt-1">
                      <summary className="cursor-pointer text-sm font-semibold text-slate-500">Different text for Facebook (optional)</summary>
                      <textarea className={`${field} mt-2 h-24`} value={r.fbCaption} aria-label={`Facebook caption for day ${r.day}`}
                        onChange={(e) => setEdit(r.day, { fbCaption: e.target.value })} />
                    </details>
                  )}
                  {r.date < today && !r.removed && <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-rose-600"><IconAlert className="h-3.5 w-3.5" /> This date is in the past, so it will not be posted.</p>}
                </div>
              );
            })}
          </div>
        )}
      </Section>

      {(problems.length > 0 || error || pastCount > 0) && (
        <div className="space-y-2">
          {error && <p role="alert" className="flex items-start gap-2 rounded-2xl bg-rose-50 p-4 text-sm font-semibold text-rose-700 ring-1 ring-inset ring-rose-200"><IconAlert className="mt-0.5 h-5 w-5 shrink-0" />{error}</p>}
          {problems.length > 0 && (
            <div className="rounded-2xl bg-rose-50 p-4 text-sm text-rose-800 ring-1 ring-inset ring-rose-200">
              <p className="font-bold">Fix these before scheduling:</p>
              <ul className="mt-1 list-disc pl-5">{problems.slice(0, 8).map((p) => <li key={p}>{p}</li>)}{problems.length > 8 && <li>and {problems.length - 8} more</li>}</ul>
            </div>
          )}
          {pastCount > 0 && <p className="rounded-2xl bg-amber-50 p-4 text-sm font-semibold text-amber-900 ring-1 ring-inset ring-amber-200">{pastCount} day{pastCount === 1 ? " is" : "s are"} in the past and will not be posted.</p>}
        </div>
      )}

      {/* Always-visible action bar, above the phone tab bar */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:bottom-0">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0 flex-1 text-sm">
            {active.length > 0 ? (
              <>
                <div className="font-extrabold text-[#032250]">{active.length} day{active.length === 1 ? "" : "s"} ready</div>
                <div className="truncate text-xs text-slate-500">{fmtDate(dates[0])} to {fmtDate(dates[dates.length - 1])}</div>
              </>
            ) : <div className="text-slate-500">Add pictures and captions to begin</div>}
          </div>
          <button type="button" disabled={!canSubmit} onClick={() => void submit()} className={`${btn.primary} min-h-12 px-6 text-base`}>
            <IconCheck className="h-5 w-5" /> Schedule
          </button>
        </div>
      </div>

      {progress && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/60 p-4" role="alertdialog" aria-modal="true" aria-label="Uploading">
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-orange-50 text-accent"><IconUpload className="h-7 w-7" /></span>
            <h3 className="mt-3 text-lg font-extrabold text-[#032250]">Saving your plan</h3>
            <p className="mt-1 text-sm text-slate-500">Uploading picture {Math.min(progress.done + 1, progress.total)} of {progress.total}. Please keep this page open.</p>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
