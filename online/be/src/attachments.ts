import { fail } from './errors.ts';
import type { FileStore } from './file-store.ts';

export const fileLimit = 10 * 1024 * 1024;
function mimeType(bytes: Uint8Array) {
  const header = Buffer.from(bytes.subarray(0, 12));
  if (header.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (header.length > 2 && header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) return 'image/jpeg';
  if (header.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'image/png';
  if (header.subarray(0, 6).toString('ascii').match(/^GIF8[79]a$/)) return 'image/gif';
  if (header.subarray(0, 4).toString('ascii') === 'RIFF' && header.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  fail(415, 'Upload a PDF or a JPEG, PNG, GIF or WebP image');
}

export async function attachment(blob: FormDataEntryValue | null) {
  if (!(blob instanceof File) || !blob.size) fail(400, 'Choose a non-empty file');
  if (blob.size > fileLimit) fail(413, 'File must be at most 10 MB');
  const name = blob.name.replace(/[\u0000-\u001f\u007f/\\]/gu, '_').trim().slice(0, 180) || 'attachment';
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const contentType = mimeType(bytes);
  return { name, bytes, contentType };
}

export async function downloadAttachment(storage: FileStore, file: { storageKey: string; name: string; contentType: string }) {
  const object = await storage.get(file.storageKey);
  if (!object) fail(404, 'File unavailable');
  const name = encodeURIComponent(file.name).replace(/['()*]/g, (char) => '%' + char.charCodeAt(0).toString(16).toUpperCase());
  return new Response(object.stream, { headers: {
    'Cache-Control': 'private, no-store', 'Content-Type': file.contentType, 'X-Content-Type-Options': 'nosniff',
    'Content-Disposition': "attachment; filename*=UTF-8''" + name,
  } });
}
