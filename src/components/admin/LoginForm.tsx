"use client";

import { useState } from "react";
import { IconAlert, IconEye, IconEyeOff, btn, field } from "./ui";

export default function LoginForm({ error }: { error: boolean }) {
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);

  return (
    <form action="/api/admin/login" method="post" onSubmit={() => setLoading(true)} className="mt-7 space-y-5">
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-bold text-slate-700">Email</label>
        <input id="email" name="email" type="email" required autoComplete="username" inputMode="email" placeholder="you@example.com" className={field} />
      </div>
      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-bold text-slate-700">Password</label>
        <div className="relative">
          <input id="password" name="password" type={show ? "text" : "password"} required autoComplete="current-password" placeholder="Your password" className={`${field} pr-12`} />
          <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"}
            className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-slate-100">
            {show ? <IconEyeOff className="h-5 w-5" /> : <IconEye className="h-5 w-5" />}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-xl bg-rose-50 px-3.5 py-3 text-sm font-semibold text-rose-700 ring-1 ring-inset ring-rose-200">
          <IconAlert className="h-5 w-5 shrink-0" /> Wrong email or password. Please try again.
        </p>
      )}
      <button type="submit" disabled={loading} className={`${btn.primary} w-full min-h-12 text-base`}>
        {loading ? "Logging in..." : "Log in"}
      </button>
    </form>
  );
}
