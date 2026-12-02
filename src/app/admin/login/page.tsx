import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin/session";
import LoginForm from "@/components/admin/LoginForm";
import { BrandMark, FacebookMark, InstagramMark } from "@/components/admin/ui";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await currentAdmin()) redirect("/admin");
  const { error } = await searchParams;

  return (
    <div className="fixed inset-0 overflow-y-auto bg-[#032250] bg-[radial-gradient(ellipse_at_top_right,rgba(250,94,2,0.35),transparent_55%)]">
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-5 py-10">
        <div className="mb-6 flex items-center justify-center gap-3 text-white">
          <BrandMark size="h-12 w-12" />
          <div className="leading-tight">
            <div className="text-xl font-extrabold">Signage World</div>
            <div className="text-xs font-semibold uppercase tracking-widest text-orange-200">Social media admin</div>
          </div>
        </div>

        <div className="rounded-3xl bg-white p-6 shadow-2xl shadow-black/30 sm:p-8">
          <h1 className="text-2xl font-extrabold text-[#032250]">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-500">Log in to manage your Facebook and Instagram posts.</p>
          <LoginForm error={Boolean(error)} />
        </div>

        <p className="mt-6 flex items-center justify-center gap-3 text-xs text-white/60">
          <FacebookMark className="h-4 w-4" /> <InstagramMark className="h-4 w-4" /> Posts go out automatically every day
        </p>
      </div>
    </div>
  );
}
