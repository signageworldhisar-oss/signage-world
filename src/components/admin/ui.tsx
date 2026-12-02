import type { ReactNode } from "react";

// ---- brand colours used across the admin ----
export const NAVY = "#032250";

// ---- buttons (class strings so they work on <button>, <a> and <Link>) ----
const base =
  "inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-bold transition sm:px-4 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
export const btn = {
  primary: `${base} bg-accent text-white shadow-sm shadow-orange-500/30 hover:bg-accent-hover`,
  navy: `${base} bg-[#032250] text-white hover:bg-[#0a3170]`,
  secondary: `${base} border border-slate-200 bg-white text-[#032250] hover:bg-slate-50`,
  danger: `${base} bg-rose-600 text-white hover:bg-rose-700`,
  dangerSoft: `${base} border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100`,
  ghost: `${base} text-slate-600 hover:bg-slate-100`,
};
export const field =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-accent focus:outline-none focus:ring-4 focus:ring-orange-100 sm:text-sm";
export const card = "rounded-2xl border border-slate-200/80 bg-white shadow-sm";

// ---- icons (simple strokes, inherit text colour) ----
type IconProps = { className?: string };
const svg = (d: ReactNode) =>
  function Icon({ className = "h-5 w-5" }: IconProps) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
        {d}
      </svg>
    );
  };
export const IconCalendar = svg(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>);
export const IconPlus = svg(<path d="M12 5v14M5 12h14" />);
export const IconUpload = svg(<><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></>);
export const IconImage = svg(<><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="1.5" /><path d="m21 16-5-5-8 8" /></>);
export const IconCheck = svg(<path d="m5 12 5 5 9-10" />);
export const IconClock = svg(<><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>);
export const IconAlert = svg(<><path d="M12 3 2 20h20L12 3Z" /><path d="M12 10v4M12 17.5v.01" /></>);
export const IconEdit = svg(<><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m13.5 6.5 4 4" /></>);
export const IconSend = svg(<path d="m21 3-9 18-2-8-8-2 19-8Z" />);
export const IconSkip = svg(<><path d="M5 5l9 7-9 7V5Z" /><path d="M19 5v14" /></>);
export const IconTrash = svg(<><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></>);
export const IconLogout = svg(<><path d="M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5" /><path d="m16 8 4 4-4 4M20 12H9" /></>);
export const IconList = svg(<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />);
export const IconX = svg(<path d="M6 6l12 12M18 6 6 18" />);
export const IconEye = svg(<><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>);
export const IconEyeOff = svg(<><path d="M3 3l18 18" /><path d="M10.6 5.1A9.6 9.6 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.4 6.5C3.6 8.3 2 12 2 12s4 7 10 7a9.5 9.5 0 0 0 4-.9" /></>);
export const IconSparkle = svg(<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />);
export const IconCopy = svg(<><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V6a2 2 0 0 1 2-2h9" /></>);

export function FacebookMark({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="currentColor" d="M13.5 21v-7.5h2.6l.4-3h-3V8.7c0-.9.3-1.5 1.5-1.5h1.6V4.5c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.2H8v3h2.5V21h3Z" />
    </svg>
  );
}
export function InstagramMark({ className = "h-4 w-4" }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={className} aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.2" cy="6.8" r=".6" fill="currentColor" />
    </svg>
  );
}

// ---- status pill ----
const STATUS: Record<string, { label: string; cls: string; dot: string }> = {
  scheduled: { label: "Scheduled", cls: "bg-sky-50 text-sky-700 ring-sky-200", dot: "bg-sky-500" },
  posted: { label: "Posted", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500" },
  partial: { label: "Half posted", cls: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  failed: { label: "Failed", cls: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500" },
  skipped: { label: "Skipped", cls: "bg-slate-100 text-slate-600 ring-slate-200", dot: "bg-slate-400" },
};
export function StatusPill({ status }: { status: string }) {
  const s = STATUS[status] ?? STATUS.scheduled;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset ${s.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
      {s.label}
    </span>
  );
}
export const statusColor = (status: string) => (STATUS[status] ?? STATUS.scheduled).dot;

// ---- dates (all YYYY-MM-DD, India calendar days) ----
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export function fmtDate(d: string): string {
  return new Date(ms(d)).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}
export function relativeDay(d: string, today: string): string {
  const diff = Math.round((ms(d) - ms(today)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return diff > 0 ? `In ${diff} days` : `${-diff} days ago`;
}

// ---- brand mark ----
export function BrandMark({ size = "h-9 w-9" }: { size?: string }) {
  return (
    <span className={`inline-grid ${size} place-items-center rounded-xl bg-accent text-sm font-black italic text-white shadow-md shadow-orange-500/30`}>
      SW
    </span>
  );
}
