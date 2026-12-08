/**
 * Input sanitization and safe media URL validation utilities.
 * All user-supplied text passes through these helpers before being persisted
 * or displayed alongside generated campus metadata.
 */

const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/g;
const HTML_TAG_REGEX = /<\/?[^>]+(>|$)/g;
const SAFE_DATA_IMAGE_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_FIREBASE_STORAGE_URL_REGEX =
  /^https:\/\/(firebasestorage\.googleapis\.com|storage\.googleapis\.com)\//i;

/**
 * Sanitizes single-line or multi-line user text by stripping ASCII control
 * characters and HTML tags, normalizing whitespace, and enforcing a max length.
 */
export function sanitizeText(value: string, maxLength: number = 1000): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(CONTROL_CHAR_REGEX, ' ')
    .replace(HTML_TAG_REGEX, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Sanitizes an uploaded filename by removing directory traversal segments,
 * path separators, control characters, and unsafe punctuation.
 */
export function sanitizeFileName(name: string, fallback: string = 'campus-photo.jpg'): string {
  if (typeof name !== 'string' || !name.trim()) return fallback;
  const baseName = name.split(/[/\\]/).pop() ?? fallback;
  const cleaned = baseName
    .replace(CONTROL_CHAR_REGEX, '')
    .replace(/\.\.+/g, '.')
    .replace(/[^A-Za-z0-9._-\s]/g, '_')
    .trim()
    .slice(0, 80);
  return cleaned || fallback;
}

/**
 * Validates that an image `src` string is a safe raster base64 data URL
 * (`image/jpeg`, `image/png`, `image/webp`), a browser-managed `blob:` URL,
 * or a verified HTTPS Firebase Storage download URL.
 * Blocks `javascript:`, `data:image/svg+xml`, `data:text/html`, and untrusted URLs.
 */
export function isSafeImageSource(src: string | undefined | null): boolean {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('blob:')) return true;
  if (SAFE_DATA_IMAGE_REGEX.test(trimmed)) return true;
  return SAFE_FIREBASE_STORAGE_URL_REGEX.test(trimmed);
}
