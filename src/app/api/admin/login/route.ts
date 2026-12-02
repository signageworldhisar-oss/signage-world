import { NextResponse } from "next/server";
import { checkCredentials, sameOrigin, startSession } from "@/lib/admin/session";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "bad origin" }, { status: 403 });

  const form = await request.formData();
  const email = String(form.get("email") ?? "");
  const password = String(form.get("password") ?? "");

  if (checkCredentials(email, password)) {
    await startSession(email);
    return NextResponse.redirect(new URL("/admin", request.url), 303);
  }
  await new Promise((r) => setTimeout(r, 800)); // slow down guessing
  return NextResponse.redirect(new URL("/admin/login?error=1", request.url), 303);
}
