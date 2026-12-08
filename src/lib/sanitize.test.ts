import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isSafeImageSource, sanitizeFileName, sanitizeText } from './sanitize.ts';

describe('sanitize pure security helpers', () => {
  it('sanitizes text by stripping HTML tags, control chars, collapsing spaces, and enforcing maxLength', () => {
    assert.equal(sanitizeText('  <b>Hello</b>\t\n  World \u0007!  '), 'Hello World !');
    assert.equal(sanitizeText('abcdef', 3), 'abc');
    assert.equal(sanitizeText(''), '');
    assert.equal(sanitizeText(null as unknown as string), '');
    assert.equal(sanitizeText(undefined as unknown as string), '');
  });

  it('sanitizes filenames against directory traversal, empty names, and unsafe characters', () => {
    assert.equal(sanitizeFileName('../../../etc/shadow'), 'shadow');
    assert.equal(sanitizeFileName('C:\\fakepath\\lab photo (1).png'), 'lab photo _1_.png');
    assert.equal(sanitizeFileName('', 'fallback.jpg'), 'fallback.jpg');
    assert.equal(sanitizeFileName('   ', 'fallback.jpg'), 'fallback.jpg');
    assert.equal(sanitizeFileName(null as unknown as string, 'fallback.jpg'), 'fallback.jpg');
    assert.ok(sanitizeFileName(`${'a'.repeat(120)}.jpg`).length <= 80);
  });

  it('allows only raster base64 data URLs, blob URLs, and verified Firebase Storage HTTPS URLs', () => {
    assert.equal(
      isSafeImageSource('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2w=='),
      true
    );
    assert.equal(
      isSafeImageSource('data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA='),
      true
    );
    assert.equal(isSafeImageSource('blob:https://campusmitra.local/1234-5678'), true);
    assert.equal(
      isSafeImageSource('https://firebasestorage.googleapis.com/v0/b/demo/o/photo.jpg'),
      true
    );
    assert.equal(
      isSafeImageSource('https://storage.googleapis.com/demo-bucket/photo.png'),
      true
    );

    assert.equal(isSafeImageSource(''), false);
    assert.equal(isSafeImageSource(null), false);
    assert.equal(isSafeImageSource(undefined), false);
    assert.equal(isSafeImageSource('javascript:alert(1)'), false);
    assert.equal(isSafeImageSource('data:image/svg+xml;base64,PHN2Zz4='), false);
    assert.equal(isSafeImageSource('http://firebasestorage.googleapis.com/insecure.jpg'), false);
    assert.equal(isSafeImageSource('https://untrusted.example.com/photo.jpg'), false);
  });
});
