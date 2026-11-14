const MAX_LEN = 100;

function toAscii(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[_.-]+|[_.-]+$/g, '')
    .slice(0, MAX_LEN);
}

function toSafeUnicode(value: string): string {
  return value
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f"\\/:*?<>|%]+/g, '_')
    .replace(/^[\s._-]+|[\s._-]+$/g, '')
    .slice(0, MAX_LEN);
}

/** RFC 5987: encodeURIComponent nhưng mã hoá thêm ' ( ) * */
function encodeRfc5987(value: string): string {
  return encodeURIComponent(value).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Tên file "<author>_<id>.mp4" đã làm sạch. */
export function buildFilename(author?: string | null, id?: string | null): { ascii: string; unicode: string } {
  const base = [author, id].filter((v): v is string => !!v && v.trim().length > 0).join('_');
  const ascii = toAscii(base) || 'tiktok';
  const unicode = toSafeUnicode(base) || ascii;
  return { ascii: `${ascii}.mp4`, unicode: `${unicode}.mp4` };
}

/** Header Content-Disposition có cả `filename` (ASCII) và `filename*` (UTF-8) cho tên tiếng Việt/emoji. */
export function contentDisposition(author?: string | null, id?: string | null): string {
  const { ascii, unicode } = buildFilename(author, id);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeRfc5987(unicode)}`;
}
