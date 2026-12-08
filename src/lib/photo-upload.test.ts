import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_PHOTO_MIME_TYPES,
  buildPhotoStoragePath,
  formatFileSize,
  MAX_PHOTO_SIZE_BYTES,
  MAX_PHOTOS_PER_TICKET,
  validatePhotoBatch,
  validatePhotoFile,
} from './photo-upload';
import { isSafeImageSource, sanitizeFileName, sanitizeText } from './sanitize';

test('validatePhotoFile accepts allowed raster MIME types within the 5 MB limit', () => {
  for (const mime of ALLOWED_PHOTO_MIME_TYPES) {
    const result = validatePhotoFile({
      name: 'facility-photo.jpg',
      type: mime,
      size: 1024 * 450,
    });
    assert.deepEqual(result, { valid: true });
  }

  // Exact 5 MB boundary is accepted
  const exactMax = validatePhotoFile({
    name: 'exact-5mb.png',
    type: 'image/png',
    size: MAX_PHOTO_SIZE_BYTES,
  });
  assert.deepEqual(exactMax, { valid: true });
});

test('validatePhotoFile rejects SVG, GIF, HTML, PDF, and empty MIME types', () => {
  const disallowedTypes = [
    'image/svg+xml',
    'image/gif',
    'application/pdf',
    'text/html',
    'application/javascript',
    '',
  ];

  for (const type of disallowedTypes) {
    const result = validatePhotoFile({
      name: 'payload.svg',
      type,
      size: 2048,
    });
    assert.equal(result.valid, false);
    if (!result.valid) {
      assert.match(result.reason, /JPG, PNG, or WebP/i);
    }
  }
});

test('validatePhotoFile rejects empty (0-byte), negative, and oversized (>5 MB) files', () => {
  const zeroBytes = validatePhotoFile({ name: 'empty.jpg', type: 'image/jpeg', size: 0 });
  assert.equal(zeroBytes.valid, false);

  const negativeBytes = validatePhotoFile({ name: 'bad.jpg', type: 'image/jpeg', size: -12 });
  assert.equal(negativeBytes.valid, false);

  const overLimit = validatePhotoFile({
    name: 'huge.webp',
    type: 'image/webp',
    size: MAX_PHOTO_SIZE_BYTES + 1,
  });
  assert.equal(overLimit.valid, false);
  if (!overLimit.valid) {
    assert.match(overLimit.reason, /5 MB limit/i);
  }
});

test('validatePhotoBatch enforces max 3 photos per ticket and skips invalid items cleanly', () => {
  const files = [
    { name: 'valid-1.jpg', type: 'image/jpeg', size: 120_000 },
    { name: 'evil.svg', type: 'image/svg+xml', size: 10_000 },
    { name: 'valid-2.png', type: 'image/png', size: 220_000 },
    { name: 'too-big.jpg', type: 'image/jpeg', size: MAX_PHOTO_SIZE_BYTES + 500 },
    { name: 'valid-3.webp', type: 'image/webp', size: 180_000 },
    { name: 'extra-4.jpg', type: 'image/jpeg', size: 90_000 },
  ];

  const batch = validatePhotoBatch(files, 0, MAX_PHOTOS_PER_TICKET);
  assert.deepEqual(
    batch.accepted.map((f) => f.name),
    ['valid-1.jpg', 'valid-2.png', 'valid-3.webp']
  );
  assert.equal(batch.rejectedMessages.length, 3);

  // When already at capacity, rejects immediately with clear limit message
  const fullBatch = validatePhotoBatch([files[0]], MAX_PHOTOS_PER_TICKET, MAX_PHOTOS_PER_TICKET);
  assert.equal(fullBatch.accepted.length, 0);
  assert.equal(fullBatch.rejectedMessages.length, 1);
  assert.match(fullBatch.rejectedMessages[0], /up to 3 photos/i);
});

test('formatFileSize formats bytes, kilobytes, and megabytes cleanly', () => {
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2 KB');
  assert.equal(formatFileSize(2.5 * 1024 * 1024), '2.5 MB');
  assert.equal(formatFileSize(-100), '0 B');
});

test('buildPhotoStoragePath produces sanitized, traversal-safe Firebase Storage paths', () => {
  assert.equal(
    buildPhotoStoragePath('uid_123', 'CM-2041', 'photo-1'),
    'ticket-photos/uid_123/CM-2041/photo-1.jpg'
  );
  assert.equal(
    buildPhotoStoragePath('../admin/root', '../../etc', 'img?bad#1'),
    'ticket-photos/adminroot/etc/imgbad1.jpg'
  );
  assert.equal(
    buildPhotoStoragePath('!!!', '...', '///'),
    'ticket-photos/student/ticket/photo.jpg'
  );
});

test('sanitizeText strips HTML tags, scripts, control chars, and enforces maxLength', () => {
  assert.equal(
    sanitizeText('  <script>alert(1)</script>Broken   socket\u0000 in Lab 204  '),
    'alert(1)Broken socket in Lab 204'
  );
  assert.equal(
    sanitizeText('<img src=x onerror=alert(1)>Leaking pipe'),
    'Leaking pipe'
  );
  assert.equal(sanitizeText('abcdef', 4), 'abcd');
});

test('sanitizeFileName removes path traversal sequences and unsafe characters', () => {
  assert.equal(sanitizeFileName('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeFileName('C:\\Users\\admin\\..\\leak photo?.jpg'), 'leak photo_.jpg');
  assert.equal(sanitizeFileName('   '), 'campus-photo.jpg');
});

test('isSafeImageSource allows raster base64, blob URLs, and verified Firebase Storage HTTPS URLs only', () => {
  assert.equal(isSafeImageSource('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isSafeImageSource('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeImageSource('data:image/webp;base64,UklGRh4AAABXRUJQ'), true);
  assert.equal(isSafeImageSource('blob:http://localhost:3000/1234-5678'), true);
  assert.equal(
    isSafeImageSource(
      'https://firebasestorage.googleapis.com/v0/b/clear-ray-qbpf3.firebasestorage.app/o/ticket-photos%2Fu1%2FCM-2041%2Fp1.jpg?alt=media'
    ),
    true
  );
  assert.equal(
    isSafeImageSource('https://storage.googleapis.com/clear-ray-qbpf3.firebasestorage.app/photo.jpg'),
    true
  );

  assert.equal(isSafeImageSource('http://firebasestorage.googleapis.com/insecure.jpg'), false);
  assert.equal(isSafeImageSource('https://evil.example.com/tracker.png'), false);
  assert.equal(isSafeImageSource('javascript:alert(1)'), false);
  assert.equal(isSafeImageSource('data:image/svg+xml;base64,PHN2Zz4='), false);
  assert.equal(isSafeImageSource('data:text/html;base64,PHNjcmlwdD4='), false);
  assert.equal(isSafeImageSource(''), false);
  assert.equal(isSafeImageSource(null), false);
});
