import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { currentAdmin } from "@/lib/admin/session";
import { BottomNav, TopNav } from "@/components/admin/AdminNav";
import { BrandMark, IconLogout } from "@/components/admin/ui";

export const metadata: Metadata = {
  title: { absolute: "Signage World Admin" },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#032250" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const email = await currentAdmin();
  return (
    <div className="min-h-screen bg-[#F3F5F9] text-slate-900">
      {email && (
        <header className="sticky top-0 z-30 bg-[#032250] shadow-md shadow-[#032250]/20">
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-3 px-4 sm:px-6">
            <Link href="/admin" className="flex items-center gap-2.5">
              <BrandMark size="h-8 w-8" />
              <span className="text-[15px] font-extrabold leading-none text-white">
                Signage World
                <span className="ml-1.5 rounded bg-white/15 px-1.5 py-0.5 align-middle text-[10px] font-bold uppercase tracking-wider text-orange-200">Admin</span>
              </span>
            </Link>
            <div className="ml-4"><TopNav /></div>
            <form action="/api/admin/logout" method="post" className="ml-auto hidden items-center gap-3 md:flex">
              <span className="max-w-[14rem] truncate text-xs text-white/60">{email}</span>
              <button type="submit" className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white">
                <IconLogout className="h-4 w-4" /> Log out
              </button>
            </form>
          </div>
        </header>
      )}
      <main className={`mx-auto max-w-5xl px-4 sm:px-6 ${email ? "py-6 pb-32 md:py-8 md:pb-28" : ""}`}>{children}</main>
      {email && <BottomNav />}
    </div>
  );
}
