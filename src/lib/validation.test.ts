import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hasValidationErrors,
  validateLoginForm,
  validateReportIssueForm,
  validateSignupForm,
} from './validation';

test('login validation catches missing and malformed credentials', () => {
  const emptyErrors = validateLoginForm({
    email: '',
    password: '',
    rememberMe: false,
  });
  assert.ok(emptyErrors.email);
  assert.ok(emptyErrors.password);
  assert.equal(hasValidationErrors(emptyErrors), true);

  const validErrors = validateLoginForm({
    email: 'aarav.patel@campus.edu',
    password: 'Password123',
    rememberMe: true,
  });
  assert.equal(hasValidationErrors(validErrors), false);
});

test('signup validation enforces campus ID, password complexity, and matching confirmation', () => {
  const badSignup = validateSignupForm({
    fullName: 'A',
    email: 'not-an-email',
    campusId: '12',
    role: 'student',
    password: 'passwordonly',
    confirmPassword: 'differentpassword',
  });
  assert.ok(badSignup.fullName);
  assert.ok(badSignup.email);
  assert.ok(badSignup.campusId);
  assert.ok(badSignup.password);
  assert.ok(badSignup.confirmPassword);

  const goodSignup = validateSignupForm({
    fullName: 'Aarav Patel',
    email: 'aarav@campus.edu',
    campusId: 'STU-2026-0418',
    role: 'student',
    password: 'Campus2026',
    confirmPassword: 'Campus2026',
  });
  assert.equal(hasValidationErrors(goodSignup), false);
});

test('text issue report validation enforces descriptive summary and exact location', () => {
  const missing = validateReportIssueForm({
    reportMethod: 'text',
    photos: [],
    title: 'Short',
    description: 'Too short',
    building: '',
    floor: '',
    roomOrArea: '',
    category: 'auto',
    priority: 'auto',
  });
  assert.ok(missing.title);
  assert.ok(missing.description);
  assert.ok(missing.building);
  assert.ok(missing.floor);
  assert.ok(missing.roomOrArea);

  const valid = validateReportIssueForm({
    reportMethod: 'text',
    photos: [],
    title: 'Broken projector HDMI cable in Seminar Hall',
    description: 'HDMI wall plate input shows no signal when connecting laptops.',
    building: 'Block A - Lecture Complex',
    floor: '2nd Floor',
    roomOrArea: 'Seminar Hall 202',
    category: 'auto',
    priority: 'auto',
  });
  assert.equal(hasValidationErrors(valid), false);
});

test('photo issue report validation requires at least one photo and makes text description optional', () => {
  const missingPhoto = validateReportIssueForm({
    reportMethod: 'photo',
    photos: [],
    title: 'Leaking pipe under Lab 204 sink',
    description: '',
    building: 'Block B - Computer Science & Labs',
    floor: '2nd Floor',
    roomOrArea: 'Lab 204',
    category: 'auto',
    priority: 'auto',
  });
  assert.ok(missingPhoto.photos);
  assert.equal(missingPhoto.description, undefined);

  const validPhoto = validateReportIssueForm({
    reportMethod: 'photo',
    photos: [
      {
        id: 'photo-1',
        name: 'pipe-leak.jpg',
        dataUrl: 'data:image/jpeg;base64,/9j/4AAQ',
        addedAt: new Date().toISOString(),
      },
    ],
    title: 'Leaking pipe under Lab 204 sink',
    description: '',
    building: 'Block B - Computer Science & Labs',
    floor: '2nd Floor',
    roomOrArea: 'Lab 204',
    category: 'auto',
    priority: 'auto',
  });
  assert.equal(hasValidationErrors(validPhoto), false);
});
