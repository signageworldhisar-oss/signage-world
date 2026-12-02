import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, scryptSync, timingSafeEqual } from "node:crypto";

const COOKIE = "sw_admin";
const MAX_AGE = 60 * 60 * 24 * 14; // 14 days

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET is missing or shorter than 32 characters");
  return s;
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

function makeToken(email: string): string {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const p = Buffer.from(JSON.stringify({ email, exp })).toString("base64url");
  return `${p}.${sign(p)}`;
}

function readToken(token?: string | null): string | null {
  if (!token) return null;
  const [p, sig] = token.split(".");
  if (!p || !sig) return null;
  const expected = Buffer.from(sign(p));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(p, "base64url").toString()) as { email: string; exp: number };
    return data.exp > Date.now() / 1000 ? data.email : null;
  } catch {
    return null;
  }
}

export async function currentAdmin(): Promise<string | null> {
  return readToken((await cookies()).get(COOKIE)?.value);
}

export async function requireAdmin(): Promise<string> {
  const email = await currentAdmin();
  if (!email) redirect("/admin/login");
  return email;
}

export async function startSession(email: string): Promise<void> {
  (await cookies()).set(COOKIE, makeToken(email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** ADMIN_PASSWORD_HASH looks like "scrypt$<saltHex>$<hashHex>" (made by scripts/hash-password.mjs). */
export function checkCredentials(email: string, password: string): boolean {
  const wantEmail = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const stored = process.env.ADMIN_PASSWORD_HASH ?? "";
  const [scheme, saltHex, hashHex] = stored.split("$");
  // Always run scrypt so a wrong email takes as long as a wrong password.
  const salt = Buffer.from(saltHex || "00", "hex");
  const want = Buffer.from(hashHex || "00", "hex");
  const got = scryptSync(password, salt, want.length || 64);
  const passwordOk = scheme === "scrypt" && got.length === want.length && timingSafeEqual(got, want);
  return Boolean(wantEmail) && email.trim().toLowerCase() === wantEmail && passwordOk;
}

/** Block cross-site posts: the Origin host must match our own host. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === request.headers.get("host");
  } catch {
    return false;
  }
}
