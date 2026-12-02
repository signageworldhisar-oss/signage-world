"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconCalendar, IconLogout, IconPlus } from "./ui";

const items = [
  { href: "/admin", label: "Schedule", Icon: IconCalendar },
  { href: "/admin/plan", label: "New plan", Icon: IconPlus },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
}

/** Links shown in the top bar on tablets and desktops. */
export function TopNav() {
  const active = useActive();
  return (
    <nav className="hidden items-center gap-1 md:flex">
      {items.map(({ href, label, Icon }) => (
        <Link key={href} href={href}
          className={`flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold transition ${active(href) ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/10 hover:text-white"}`}>
          <Icon className="h-4 w-4" /> {label}
        </Link>
      ))}
    </nav>
  );
}

/** Thumb-friendly tab bar fixed to the bottom of the screen on phones. */
export function BottomNav() {
  const active = useActive();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Main">
      <ul className="mx-auto grid h-16 max-w-md grid-cols-3 items-center">
        {items.map(({ href, label, Icon }) => (
          <li key={href}>
            <Link href={href} className={`flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-bold ${active(href) ? "text-accent" : "text-slate-500"}`}>
              <Icon className="h-6 w-6" />
              {label}
            </Link>
          </li>
        ))}
        <li>
          <form action="/api/admin/logout" method="post" className="flex justify-center">
            <button type="submit" className="flex flex-col items-center gap-0.5 py-1.5 text-[11px] font-bold text-slate-500">
              <IconLogout className="h-6 w-6" />
              Log out
            </button>
          </form>
        </li>
      </ul>
    </nav>
  );
}
