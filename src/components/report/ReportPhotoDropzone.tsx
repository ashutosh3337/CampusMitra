import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Camera, ImagePlus, Upload, X } from 'lucide-react';
import { MAX_PHOTOS_PER_TICKET } from '../../lib/photo-upload';
import { isSafeImageSource } from '../../lib/sanitize';
import { cn } from '../../lib/utils';
import type { TicketPhoto } from '../../types';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import { EASE_OUT_EXPO } from '../ui/motion';

export interface ReportPhotoDropzoneProps {
  isPhotoMode: boolean;
  photos: TicketPhoto[];
  error?: string;
  statusMessage: string | null;
  onSelectFiles: (files: FileList | null) => void;
  onOpenFilePicker: () => void;
  onOpenCamera: () => void;
  onRemovePhoto: (photoId: string) => void;
}

/**
 * Accessible photo attachment dropzone and live preview thumbnail grid.
 * Enforces descriptive alt text, keyboard-accessible remove buttons, and
 * polite `aria-live` status announcements for upload validation feedback.
 */
export function ReportPhotoDropzone({
  isPhotoMode,
  photos,
  error,
  statusMessage,
  onSelectFiles,
  onOpenFilePicker,
  onOpenCamera,
  onRemovePhoto,
}: ReportPhotoDropzoneProps) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingOver(false);
    onSelectFiles(e.dataTransfer.files);
  };

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {isPhotoMode ? (
          <motion.div
            key="photo-upload-primary"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
          >
            <Label htmlFor="issue-photo-upload" required>
              Photo Evidence ({photos.length}/{MAX_PHOTOS_PER_TICKET})
            </Label>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={handleDrop}
              className={cn(
                'rounded-2xl border-2 border-dashed p-5 text-center transition-colors',
                isDraggingOver
                  ? 'border-blue-600 bg-blue-50/70 dark:border-sky-400 dark:bg-sky-400/10'
                  : error
                  ? 'border-rose-400 bg-rose-50/40 dark:border-rose-500/70 dark:bg-rose-500/5'
                  : 'border-slate-300 dark:border-white/[0.12] bg-slate-50/70 dark:bg-white/[0.02]'
              )}
            >
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 dark:bg-sky-400/12 text-blue-700 dark:text-sky-400">
                <Camera className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                Snap or drop a photo of the campus issue
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                JPG, PNG, or WebP (max 5 MB each) · Up to {MAX_PHOTOS_PER_TICKET} photos attached to
                the work order
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={onOpenFilePicker}
                  disabled={photos.length >= MAX_PHOTOS_PER_TICKET}
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Choose Photo
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onOpenCamera}
                  disabled={photos.length >= MAX_PHOTOS_PER_TICKET}
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  Use Camera
                </Button>
              </div>
            </div>

            {error && (
              <p
                role="alert"
                className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {error}
              </p>
            )}
            {statusMessage && (
              <p
                role="status"
                aria-live="polite"
                className="mt-1.5 text-xs text-amber-700 dark:text-amber-400"
              >
                {statusMessage}
              </p>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="photo-upload-compact"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="space-y-1.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-50/70 dark:bg-white/[0.02] px-4 py-3">
              <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-400">
                <ImagePlus
                  className="h-4 w-4 text-blue-700 dark:text-sky-400 shrink-0"
                  aria-hidden="true"
                />
                <span>
                  Add up to {MAX_PHOTOS_PER_TICKET} JPG, PNG, or WebP photos (optional, max 5 MB
                  each).
                </span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={onOpenFilePicker}
                disabled={photos.length >= MAX_PHOTOS_PER_TICKET}
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                Add Photo
              </Button>
            </div>
            {statusMessage && (
              <p
                role="status"
                aria-live="polite"
                className="text-xs text-amber-700 dark:text-amber-400"
              >
                {statusMessage}
              </p>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Live Photo Thumbnails Preview */}
      <AnimatePresence>
        {photos.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="grid grid-cols-2 sm:grid-cols-3 gap-3"
            data-testid="photo-preview-grid"
          >
            {photos.map((photo, index) => {
              const imgSrc =
                photo.previewUrl && isSafeImageSource(photo.previewUrl)
                  ? photo.previewUrl
                  : isSafeImageSource(photo.dataUrl)
                  ? photo.dataUrl
                  : '';
              return (
                <motion.div
                  key={photo.id}
                  layout
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  className="group relative overflow-hidden rounded-xl border border-slate-900/[0.08] dark:border-white/[0.1] bg-slate-100 dark:bg-[#060913]"
                >
                  <div className="aspect-4/3 w-full overflow-hidden">
                    {imgSrc && (
                      <img
                        src={imgSrc}
                        alt={`Attached facility evidence photo ${index + 1} of ${photos.length}: ${photo.name}`}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] bg-white dark:bg-[#0C1324]">
                    <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                      {photo.name}
                    </span>
                    {photo.sizeLabel && (
                      <span className="font-mono text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                        {photo.sizeLabel}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemovePhoto(photo.id)}
                    aria-label={`Remove photo ${photo.name}`}
                    className="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-slate-950/75 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
