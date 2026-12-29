import { extname } from 'node:path';

const SIGNATURE = Buffer.from('%PDF-');
const END_MARKER = Buffer.from('%%EOF');

/** Returns why an upload is not an acceptable PDF, or null when it is. */
export function pdfProblem(file: { name: string; mimeType: string; body: Buffer }): string | null {
  if (file.body.length === 0) return 'The file is empty.';
  if (extname(file.name).toLowerCase() !== '.pdf') return 'The file name must end in .pdf.';
  if (file.mimeType !== 'application/pdf') return 'The file was not sent as a PDF.';
  if (!file.body.subarray(0, SIGNATURE.length).equals(SIGNATURE))
    return 'The file content is not a PDF.';
  if (!file.body.subarray(-1024).includes(END_MARKER))
    return 'The PDF is incomplete. Export it again and retry.';
  return null;
}

/** Keeps a readable name for people while removing paths and control characters. */
export function safeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '').trim();
  return (cleaned.replace(/\.pdf$/i, '').slice(0, 150) || 'paper') + '.pdf';
}
