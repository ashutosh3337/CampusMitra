import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import type { TicketPhoto } from '../types';
import { isSafeImageSource, sanitizeFileName } from './sanitize';
import { storage } from './firebase';

/** Allowed raster image MIME types for campus facility photo evidence. */
export const ALLOWED_PHOTO_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type AllowedPhotoMimeType = (typeof ALLOWED_PHOTO_MIME_TYPES)[number];

/** Maximum permitted size per uploaded image file (5 MB). */
export const MAX_PHOTO_SIZE_BYTES = 5 * 1024 * 1024;

/** Maximum number of photos attached to a single facility issue ticket. */
export const MAX_PHOTOS_PER_TICKET = 3;

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_PHOTO_MIME_TYPES);

/**
 * Minimal file metadata shape validated by {@link validatePhotoFile}.
 * Decoupled from the browser `File` constructor so unit tests run directly in Node.
 */
export interface PhotoValidationInput {
  name: string;
  type: string;
  size: number;
}

export type PhotoValidationResult =
  | { valid: true }
  | { valid: false; reason: string };

/**
 * Formats a byte count into a human-readable file size label (`B`, `KB`, or `MB`).
 */
export function formatFileSize(bytes: number): string {
  const safeBytes = Math.max(0, bytes);
  if (safeBytes < 1024) return `${safeBytes} B`;
  if (safeBytes < 1024 * 1024) return `${Math.round(safeBytes / 1024)} KB`;
  return `${(safeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Builds a sanitized, path-traversal-safe Firebase Storage object key for a ticket photo.
 */
export function buildPhotoStoragePath(
  userId: string,
  ticketId: string,
  photoId: string
): string {
  const cleanSegment = (raw: string, fallback: string) =>
    raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || fallback;
  return `ticket-photos/${cleanSegment(userId, 'student')}/${cleanSegment(ticketId, 'ticket')}/${cleanSegment(photoId, 'photo')}.jpg`;
}

/**
 * Validates a single uploaded photo against the strict MIME allowlist
 * (`image/jpeg`, `image/png`, `image/webp`) and file-size bounds (1 B – 5 MB).
 */
export function validatePhotoFile(file: PhotoValidationInput): PhotoValidationResult {
  const safeName = sanitizeFileName(file.name);
  const normalizedType = (file.type || '').trim().toLowerCase();

  if (!ALLOWED_MIME_SET.has(normalizedType)) {
    return {
      valid: false,
      reason: `"${safeName}" is not a supported format. Upload JPG, PNG, or WebP images only.`,
    };
  }

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      reason: `"${safeName}" is empty and could not be attached.`,
    };
  }

  if (file.size > MAX_PHOTO_SIZE_BYTES) {
    return {
      valid: false,
      reason: `"${safeName}" exceeds the 5 MB limit (${formatFileSize(file.size)}).`,
    };
  }

  return { valid: true };
}

/**
 * Validates a batch of candidate photo files against per-file rules and remaining
 * attachment slots, returning both accepted files and user-facing rejection notes.
 */
export function validatePhotoBatch<T extends PhotoValidationInput>(
  files: readonly T[],
  existingCount: number,
  maxPhotos: number = MAX_PHOTOS_PER_TICKET
): { accepted: T[]; rejectedMessages: string[] } {
  const remainingSlots = Math.max(0, maxPhotos - existingCount);
  const accepted: T[] = [];
  const rejectedMessages: string[] = [];

  if (remainingSlots === 0 && files.length > 0) {
    return {
      accepted: [],
      rejectedMessages: [`You can attach up to ${maxPhotos} photos per issue.`],
    };
  }

  for (const file of files) {
    const check = validatePhotoFile(file);
    if (!check.valid) {
      rejectedMessages.push(check.reason);
      continue;
    }
    if (accepted.length >= remainingSlots) {
      rejectedMessages.push(
        `Only ${maxPhotos} photos can be attached per issue; extra files were skipped.`
      );
      break;
    }
    accepted.push(file);
  }

  return { accepted, rejectedMessages };
}

/**
 * Creates a browser `blob:` object URL for instant, memory-efficient thumbnail
 * rendering. Always release via {@link revokePhotoPreviewUrl} on removal/unmount.
 */
export function createPhotoPreviewUrl(file: Blob): string | undefined {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return undefined;
  }
  return URL.createObjectURL(file);
}

/**
 * Revokes a previously created `blob:` object URL to prevent browser memory leaks.
 */
export function revokePhotoPreviewUrl(url?: string): void {
  if (
    typeof url === 'string' &&
    url.startsWith('blob:') &&
    typeof URL !== 'undefined' &&
    typeof URL.revokeObjectURL === 'function'
  ) {
    URL.revokeObjectURL(url);
  }
}

/**
 * Reads an image file and re-encodes it through an off-screen `<canvas>` as a
 * bounded JPEG data URL (max 1080px), stripping EXIF metadata and keeping storage light.
 */
export function compressImageToDataUrl(file: File, maxDim: number = 1080): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = createPhotoPreviewUrl(file);
    if (!objectUrl) {
      reject(new Error('Browser image processing is unavailable.'));
      return;
    }

    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Could not initialize image encoder.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      } catch {
        reject(new Error('Could not process the selected image.'));
      } finally {
        revokePhotoPreviewUrl(objectUrl);
      }
    };
    img.onerror = () => {
      revokePhotoPreviewUrl(objectUrl);
      reject(new Error('Selected file is not a readable image.'));
    };
    img.src = objectUrl;
  });
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/i.exec(dataUrl);
  if (!match) return null;
  const mime = match[1];
  const binary = atob(match[2]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * Uploads a validated, canvas-re-encoded ticket photo to Firebase Storage and returns
 * a cloud-backed {@link TicketPhoto} reference with its verified HTTPS download URL.
 * Falls back safely to the local photo metadata when Firebase Storage is unavailable.
 */
export async function uploadTicketPhotoToStorage(
  photo: TicketPhoto,
  context: { userId: string; ticketId: string }
): Promise<{ photo: TicketPhoto; uploadedToCloud: boolean }> {
  const { previewUrl: _transientPreview, ...cleanPhoto } = photo;
  const sanitizedPhoto: TicketPhoto = {
    ...cleanPhoto,
    name: sanitizeFileName(cleanPhoto.name),
  };

  if (!storage || !isSafeImageSource(sanitizedPhoto.dataUrl)) {
    return { photo: sanitizedPhoto, uploadedToCloud: false };
  }

  // Already hosted on Firebase Storage
  if (sanitizedPhoto.dataUrl.startsWith('https://')) {
    return { photo: sanitizedPhoto, uploadedToCloud: true };
  }

  const blob = dataUrlToBlob(sanitizedPhoto.dataUrl);
  if (!blob || blob.size > MAX_PHOTO_SIZE_BYTES) {
    return { photo: sanitizedPhoto, uploadedToCloud: false };
  }

  const storagePath = buildPhotoStoragePath(context.userId, context.ticketId, sanitizedPhoto.id);
  try {
    const objectRef = ref(storage, storagePath);
    await uploadBytes(objectRef, blob, {
      contentType: blob.type || 'image/jpeg',
      cacheControl: 'public, max-age=31536000',
    });
    const downloadUrl = await getDownloadURL(objectRef);
    return {
      photo: {
        ...sanitizedPhoto,
        dataUrl: downloadUrl,
        storagePath,
      },
      uploadedToCloud: true,
    };
  } catch {
    console.info('[CampusMitra] Photo stored via local fallback (Firebase Storage unavailable)', {
      ticketId: context.ticketId,
      photoId: sanitizedPhoto.id,
    });
    return { photo: sanitizedPhoto, uploadedToCloud: false };
  }
}

/**
 * Removes an uploaded ticket photo from Firebase Storage during cleanup.
 */
export async function deleteTicketPhotoFromStorage(storagePath?: string): Promise<void> {
  if (!storage || !storagePath || !storagePath.startsWith('ticket-photos/')) {
    return;
  }
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Ignore missing object or offline cleanup errors
  }
}
