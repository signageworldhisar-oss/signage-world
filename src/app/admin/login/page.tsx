import { redirect } from "next/navigation";
import { currentAdmin } from "@/lib/admin/session";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (await currentAdmin()) redirect("/admin");
  const { error } = await searchParams;

  return (
    <div className="mx-auto mt-16 max-w-sm rounded-2xl border border-border-light bg-white p-8 shadow-sm">
      <h1 className="text-2xl font-extrabold text-charcoal">
        Signage World <span className="text-accent">Admin</span>
      </h1>
      <p className="mt-1 text-sm text-muted">Log in to manage the social media schedule.</p>
      <form action="/api/admin/login" method="post" className="mt-6 space-y-4">
        <label className="block text-sm font-semibold">
          Email
          <input name="email" type="email" required autoComplete="username"
            className="mt-1 w-full rounded-lg border border-border-light px-3 py-2 font-normal focus:border-accent focus:outline-none" />
        </label>
        <label className="block text-sm font-semibold">
          Password
          <input name="password" type="password" required autoComplete="current-password"
            className="mt-1 w-full rounded-lg border border-border-light px-3 py-2 font-normal focus:border-accent focus:outline-none" />
        </label>
        {error && <p className="text-sm font-semibold text-red-600">Wrong email or password.</p>}
        <button type="submit" className="w-full rounded-lg bg-accent px-4 py-3 font-bold text-white hover:bg-accent-hover">
          Log in
        </button>
      </form>
    </div>
  );
}
