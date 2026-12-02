import type { Metadata } from "next";
import Link from "next/link";
import { currentAdmin } from "@/lib/admin/session";

export const metadata: Metadata = {
  title: { absolute: "Signage World Admin" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const email = await currentAdmin();
  return (
    <div className="min-h-screen bg-surface-light">
      {email && (
        <header className="border-b border-border-light bg-white">
          <div className="mx-auto flex max-w-5xl items-center gap-4 px-4 py-3">
            <Link href="/admin" className="font-extrabold text-charcoal">
              Signage World <span className="text-accent">Admin</span>
            </Link>
            <nav className="ml-4 flex gap-4 text-sm font-semibold">
              <Link href="/admin" className="hover:text-accent">Schedule</Link>
              <Link href="/admin/plan" className="hover:text-accent">New plan</Link>
            </nav>
            <form action="/api/admin/logout" method="post" className="ml-auto">
              <span className="mr-3 hidden text-xs text-muted sm:inline">{email}</span>
              <button type="submit" className="text-sm font-semibold text-muted hover:text-charcoal">Log out</button>
            </form>
          </div>
        </header>
      )}
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}
