import { NextResponse } from "next/server";
import { endSession, sameOrigin } from "@/lib/admin/session";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "bad origin" }, { status: 403 });
  await endSession();
  return NextResponse.redirect(new URL("/admin/login", request.url), 303);
}
