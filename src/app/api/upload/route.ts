import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { saveUpload } from "@/lib/storage";

export const runtime = "nodejs";

const MAX_BYTES = 8 * 1024 * 1024;

/** Logo / image upload for the designer. Returns a URL the design can store. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to upload artwork." }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "No file received." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Images must be 8 MB or smaller." }, { status: 413 });
  }
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) {
    return NextResponse.json({ error: "Use a PNG, JPG, WebP or SVG image." }, { status: 415 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const url = await saveUpload(file.name || "logo.png", bytes);
  return NextResponse.json({ url });
}
