"use client";
import { supabase } from "@/lib/supabase/client";
import type { FileKind } from "@/lib/supabase/types";

export const BUCKET = "client-files";
export const MAX_BYTES = 10 * 1024 * 1024; // 10 MB — matches the database rule

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const TYPES: Record<string, string> = { pdf: "application/pdf", docx: DOCX };
export const ACCEPT = ".pdf,.docx,application/pdf," + DOCX;

export type OrderFile = {
  id: string;
  order_id: string;
  user_id: string;
  kind: FileKind;
  storage_path: string;
  original_filename: string;
  mime_type: string;
  size_bytes: number;
  version: number;
  uploaded_by: string;
  created_at: string;
};

/**
 * Works out the file type from its extension. Phones often report an empty or
 * generic type for Word files, so the extension is the reliable signal.
 */
export function fileTypeOf(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return TYPES[ext] ?? null;
}

export function validateFile(file: File): string | null {
  if (!fileTypeOf(file)) return `"${file.name}" isn't a PDF or Word (.docx) file.`;
  if (file.size === 0) return `"${file.name}" is empty.`;
  if (file.size > MAX_BYTES) return `"${file.name}" is larger than 10 MB.`;
  return null;
}

/** Safe storage name: letters, digits, dot, dash, underscore only. */
export function safeName(name: string): string {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  return `${base || "file"}${ext ? "." + ext : ""}`;
}

export const humanSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/**
 * Uploads a client file into their private folder and records it on the order.
 * Path: {client_id}/{order_id}/{kind}/{random}-{name}
 * The database re-checks everything (owner, order status, type, size).
 */
export async function uploadOrderFile(opts: {
  file: File;
  orderId: string;
  ownerId: string;
  uploaderId: string;
  kind: FileKind;
}): Promise<{ error?: string }> {
  const { file, orderId, ownerId, uploaderId, kind } = opts;
  const problem = validateFile(file);
  if (problem) return { error: problem };

  const contentType = fileTypeOf(file)!;
  const path = `${ownerId}/${orderId}/${kind}/${crypto.randomUUID().slice(0, 8)}-${safeName(file.name)}`;
  const sb = supabase();

  // Re-wrap with the correct type: supabase-js sends a File's own type, and
  // phones often leave it blank for .docx, which the private bucket would reject.
  const body = new File([file], safeName(file.name), { type: contentType });
  const up = await sb.storage.from(BUCKET).upload(path, body, { contentType, upsert: false });
  if (up.error) return { error: friendlyError(up.error.message) };

  const { error } = await sb.from("order_files").insert({
    order_id: orderId,
    user_id: ownerId,
    kind,
    storage_path: path,
    original_filename: file.name.slice(0, 255),
    mime_type: contentType,
    size_bytes: file.size,
    uploaded_by: uploaderId,
  });
  if (error) {
    // Don't leave an orphaned file behind if the record was refused.
    await sb.storage.from(BUCKET).remove([path]);
    return { error: friendlyError(error.message) };
  }
  return {};
}

/** Opens a file through a short-lived (60 s) private download link. */
export async function downloadOrderFile(f: OrderFile): Promise<{ error?: string }> {
  const { data, error } = await supabase()
    .storage.from(BUCKET)
    .createSignedUrl(f.storage_path, 60, { download: f.original_filename });
  if (error || !data) return { error: "Couldn't create a download link. Please try again." };
  window.location.assign(data.signedUrl);
  return {};
}

export async function deleteOrderFile(f: OrderFile): Promise<{ error?: string }> {
  const sb = supabase();
  const { data, error } = await sb.from("order_files").delete().eq("id", f.id).select("id");
  if (error) return { error: friendlyError(error.message) };
  if (!data?.length) return { error: "This file can no longer be removed — work on your order has started." };
  await sb.storage.from(BUCKET).remove([f.storage_path]);
  return {};
}

function friendlyError(msg: string): string {
  if (/row-level security|violates row/i.test(msg))
    return "Uploads aren't open for this order right now. If you think that's wrong, message James.";
  if (/mime|content type|invalid_mime/i.test(msg)) return "Only PDF and Word (.docx) files are accepted.";
  if (/size|too large|payload/i.test(msg)) return "Files must be 10 MB or smaller.";
  return msg;
}
