import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { put } from "@vercel/blob";
import { currentAdmin, sameOrigin } from "@/lib/admin/session";

export const maxDuration = 30;
const MAX_BYTES = 4 * 1024 * 1024; // server uploads are limited to ~4.5 MB

// The browser converts every image to a JPEG under ~1 MB first, then sends the raw bytes here.
export async function POST(request: Request) {
  if (!(await currentAdmin())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!sameOrigin(request)) return NextResponse.json({ error: "bad origin" }, { status: 403 });

  const rawName = new URL(request.url).searchParams.get("name") ?? "image.jpg";
  const safe = rawName.replace(/[^a-zA-Z0-9._-]/g, "-").replace(/\.+/g, ".").slice(-60) || "image.jpg";

  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_BYTES) {
    return NextResponse.json({ error: "Image is empty or larger than 4 MB" }, { status: 413 });
  }
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!isJpeg) return NextResponse.json({ error: "Only JPEG images are accepted" }, { status: 415 });

  const pathname = `posts/${Date.now()}-${randomUUID().slice(0, 8)}-${safe.replace(/\.[^.]+$/, "")}.jpg`;

  const blobConfigured = Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
  if (!blobConfigured && process.env.NODE_ENV !== "production") {
    // Local development only: keep the file under public/ so the dashboard can preview it.
    const dir = path.join(process.cwd(), "public", "_dev-uploads");
    await fs.mkdir(dir, { recursive: true });
    const file = pathname.replace("posts/", "");
    await fs.writeFile(path.join(dir, file), bytes);
    return NextResponse.json({ url: `/_dev-uploads/${file}` });
  }

  const blob = await put(pathname, bytes, {
    access: "public",
    contentType: "image/jpeg",
    addRandomSuffix: false,
  });
  return NextResponse.json({ url: blob.url });
}
