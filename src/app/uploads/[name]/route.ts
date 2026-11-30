import path from "node:path";
import { NextResponse } from "next/server";
import { downloadStored, mimeForExt } from "@/lib/storage";

export const runtime = "nodejs";


/**
 * Serves designer image uploads. Filenames are random and unguessable, and the
 * only supported types are images; anything else 404s.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[A-Za-z0-9._-]+$/.test(name)) return new NextResponse("Not found", { status: 404 });

  const bytes = await downloadStored(`uploads/${name}`);
  if (!bytes) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": mimeForExt(path.extname(name)),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
