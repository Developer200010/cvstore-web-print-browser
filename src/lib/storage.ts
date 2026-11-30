import path from "node:path";
import { createAdminClient } from "./supabase/admin";

export const STORAGE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET ?? "digital-heroes";

function safePart(value: string): string {
  return value.normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "_").slice(0, 60) || "output";
}

export function slugForFile(value: string): string { return safePart(value); }
export function today(): string { return new Date().toISOString().slice(0, 10); }

export function orderFilePath(orderNumber: string, productName: string, output: string, ext: string): string {
  const order = safePart(orderNumber);
  return `orders/${order}/${order}_${safePart(productName)}_${today()}_${safePart(output)}.${ext}`;
}

export function uploadPath(filename: string): string {
  const ext = (path.extname(filename) || ".bin").toLowerCase().replace(/[^.a-z0-9]/g, "");
  return `uploads/${Date.now().toString(36)}-${crypto.randomUUID().slice(0, 8)}${ext}`;
}

export async function uploadStored(storagePath: string, data: Buffer, contentType?: string): Promise<void> {
  const { error } = await createAdminClient().storage.from(STORAGE_BUCKET).upload(storagePath, data, {
    contentType: contentType ?? mimeForExt(path.extname(storagePath)), upsert: true,
  });
  if (error) throw new Error(`Supabase Storage upload failed: ${error.message}`);
}

export async function downloadStored(storagePath: string): Promise<Buffer | null> {
  const { data, error } = await createAdminClient().storage.from(STORAGE_BUCKET).download(storagePath.replace(/^\/+/, ""));
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

export async function deleteStored(storagePath: string): Promise<void> {
  const { error } = await createAdminClient().storage.from(STORAGE_BUCKET).remove([storagePath.replace(/^\/+/, "")]);
  if (error) throw new Error(`Supabase Storage delete failed: ${error.message}`);
}

export async function saveUpload(filename: string, data: Buffer): Promise<string> {
  const storagePath = uploadPath(filename);
  await uploadStored(storagePath, data);
  return `/uploads/${storagePath.slice("uploads/".length)}`;
}

export async function uploadBytes(src: string): Promise<Buffer | null> {
  const match = /^\/uploads\/([A-Za-z0-9._-]+)$/.exec(src);
  return match ? downloadStored(`uploads/${match[1]}`) : null;
}

export function mimeForExt(ext: string): string {
  switch (ext.toLowerCase()) {
    case ".png": return "image/png";
    case ".jpg": case ".jpeg": return "image/jpeg";
    case ".svg": return "image/svg+xml";
    case ".webp": return "image/webp";
    case ".gif": return "image/gif";
    case ".pdf": return "application/pdf";
    case ".csv": return "text/csv";
    case ".zip": return "application/zip";
    default: return "application/octet-stream";
  }
}

export function bytesToDataUrl(bytes: Buffer, ext: string): string {
  return `data:${mimeForExt(ext)};base64,${bytes.toString("base64")}`;
}
