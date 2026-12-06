import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsvDocument,
  escapeSpreadsheetCell,
  filterSubmissions,
  findSheetRowIndicesToDelete,
  formatReadableTimestamp,
  formatSheetRange,
  hasAnyFormInput,
  parseAppsScriptDeleteResponse,
  removeSubmissionById,
  validateAppsScriptWebhookUrl,
  validateField,
  validateForm,
  validateGoogleWorkspaceUrl,
} from './formValidation.ts';
import type { FormSubmission } from '../types/form.ts';

test('formatReadableTimestamp formats ISO timestamps cleanly like Dec 6, 2026, 6:26 PM', () => {
  const formatted = formatReadableTimestamp('2026-12-06T11:26:52.574Z', 'Asia/Jakarta');
  assert.equal(formatted, 'Dec 6, 2026, 6:26 PM');
  assert.equal(formatReadableTimestamp('Dec 6, 2026, 6:23 PM'), 'Dec 6, 2026, 6:23 PM');
});

test('requires name and rejects whitespace-only or single-char names', () => {
  assert.ok(validateField('name', '') !== undefined);
  assert.ok(validateField('name', '   ') !== undefined);
  assert.ok(validateField('name', 'A') !== undefined);
  assert.equal(validateField('name', '  Budi Santoso  '), undefined);
});

test('allows optional fields nim, univ, kelas, and kesanPesan to be empty', () => {
  const result = validateForm({
    name: 'Andi Pratama',
    nim: '',
    univ: '',
    kelas: '',
    kesanPesan: '',
  });
  assert.equal(result.valid, true);
  assert.deepEqual(result.errors, {});
  assert.deepEqual(result.normalized, {
    name: 'Andi Pratama',
    nim: '',
    univ: '',
    kelas: '',
    kesanPesan: '',
  });
});

test('validates optional nim format when provided', () => {
  assert.equal(validateField('nim', '13522048'), undefined);
  assert.equal(validateField('nim', 'A11.2022/14001-B'), undefined);
  assert.ok(validateField('nim', '13522<script>') !== undefined);
});

test('validates optional kesanPesan length limit', () => {
  assert.equal(validateField('kesanPesan', 'Acaranya seru banget!'), undefined);
  assert.ok(validateField('kesanPesan', 'a'.repeat(501)) !== undefined);
});

test('validateForm catches missing required name even when optional fields are filled', () => {
  const result = validateForm({
    name: '   ',
    nim: '210411100123',
    univ: 'Universitas Indonesia',
    kelas: 'IF-45-01',
    kesanPesan: 'Mantap',
  });
  assert.equal(result.valid, false);
  assert.ok(result.errors.name);
  assert.equal(result.errors.nim, undefined);
});

test('hasAnyFormInput detects empty vs populated forms', () => {
  assert.equal(
    hasAnyFormInput({ name: '', nim: '  ', univ: '', kelas: '', kesanPesan: '' }),
    false
  );
  assert.equal(
    hasAnyFormInput({ name: '', nim: '', univ: 'ITB', kelas: '', kesanPesan: '' }),
    true
  );
  assert.equal(
    hasAnyFormInput({ name: '', nim: '', univ: '', kelas: '', kesanPesan: 'Seru!' }),
    true
  );
});

test('escapeSpreadsheetCell neutralizes formula injection prefixes', () => {
  assert.equal(escapeSpreadsheetCell('=CMD("calc")'), '\'=CMD("calc")');
  assert.equal(escapeSpreadsheetCell('+SUM(A1:A2)'), '\'+SUM(A1:A2)');
  assert.equal(escapeSpreadsheetCell('-100'), '\'-100');
  assert.equal(escapeSpreadsheetCell('@import'), '\'@import');
  assert.equal(escapeSpreadsheetCell('Siti Nurhaliza'), 'Siti Nurhaliza');
});

test('buildCsvDocument escapes quotes and formula payloads cleanly', () => {
  const rows: FormSubmission[] = [
    {
      id: 'RES-101',
      timestamp: '2026-12-06T10:00:00.000Z',
      name: 'Rina "Rin" Wijaya',
      nim: '13521001',
      univ: 'ITB',
      kelas: '=IF-01',
      kesanPesan: 'Seru & bermanfaat',
      syncedToGoogleSheet: true,
      syncTarget: 'local_sheet',
    },
  ];
  const csv = buildCsvDocument(rows);
  assert.ok(csv.includes('"Rina ""Rin"" Wijaya"'));
  assert.ok(csv.includes('"\'=IF-01"'));
  assert.ok(csv.includes('"Seru & bermanfaat"'));
});

test('filterSubmissions filters across name, nim, univ, kelas, and kesanPesan', () => {
  const rows: FormSubmission[] = [
    {
      id: 'RES-101',
      timestamp: '2026-12-06T10:00:00.000Z',
      name: 'Siti Nurhaliza',
      nim: '2206012345',
      univ: 'Universitas Indonesia',
      kelas: 'CS-A',
      kesanPesan: 'Workshopnya keren',
      syncedToGoogleSheet: true,
      syncTarget: 'local_sheet',
    },
    {
      id: 'RES-102',
      timestamp: '2026-12-06T10:05:00.000Z',
      name: 'Budi Santoso',
      nim: '13522048',
      univ: 'Institut Teknologi Bandung',
      kelas: 'IF-31',
      kesanPesan: 'Materi sangat jelas',
      syncedToGoogleSheet: true,
      syncTarget: 'local_sheet',
    },
  ];
  assert.equal(filterSubmissions(rows, 'bandung').length, 1);
  assert.equal(filterSubmissions(rows, '220601').length, 1);
  assert.equal(filterSubmissions(rows, 'IF-31').length, 1);
  assert.equal(filterSubmissions(rows, 'keren').length, 1);
  assert.equal(filterSubmissions(rows, '').length, 2);
});

test('removeSubmissionById removes matching submission and reports removed status', () => {
  const rows: FormSubmission[] = [
    {
      id: 'RES-101',
      timestamp: 'Dec 6, 2026, 6:00 PM',
      name: 'Siti Nurhaliza',
      nim: '2206012345',
      univ: 'UI',
      kelas: 'CS-A',
      kesanPesan: 'Bagus',
      syncedToGoogleSheet: true,
      syncTarget: 'local_sheet',
    },
    {
      id: 'RES-102',
      timestamp: 'Dec 6, 2026, 6:05 PM',
      name: 'Budi Santoso',
      nim: '13522048',
      univ: 'ITB',
      kelas: 'IF-31',
      kesanPesan: 'Mantap',
      syncedToGoogleSheet: true,
      syncTarget: 'local_sheet',
    },
  ];
  const res = removeSubmissionById(rows, 'RES-101');
  assert.equal(res.removed, true);
  assert.equal(res.next.length, 1);
  assert.equal(res.next[0].id, 'RES-102');

  const missing = removeSubmissionById(rows, 'RES-999');
  assert.equal(missing.removed, false);
  assert.equal(missing.next.length, 2);
});

test('formatSheetRange quotes sheet titles with spaces and apostrophes', () => {
  assert.equal(formatSheetRange('Form Responses 1', 'A:G'), "'Form Responses 1'!A:G");
  assert.equal(formatSheetRange("User's Sheet", 'A1:G1'), "'User''s Sheet'!A1:G1");
});

test('findSheetRowIndicesToDelete matches by ID across columns or timestamp+name fallback', () => {
  const rows = [
    ['Timestamp', 'Response ID', 'Name', 'NIM', 'Univ', 'Kelas', 'Kesan & Pesan'],
    ['Dec 6, 2026, 3:15 PM', 'RES-2401', 'Siti Nurhaliza', '2206012345', 'UI', 'CS-A', 'Bagus'],
    ['Dec 6, 2026, 4:35 PM', '', 'Nadia Putri', '11261031', 'BSI', '15.1b.28', 'Mantap'],
    ['Dec 6, 2026, 5:00 PM', 'RES-2401', 'Siti Nurhaliza', '2206012345', 'UI', 'CS-A', 'Duplikat'],
  ];

  // Matches duplicate rows bottom-up by ID
  assert.deepEqual(findSheetRowIndicesToDelete(rows, { id: 'RES-2401' }), [3, 1]);

  // Falls back to timestamp + name when ID cell in sheet is empty
  assert.deepEqual(
    findSheetRowIndicesToDelete(rows, {
      id: 'RES-2404',
      timestamp: 'Dec 6, 2026, 4:35 PM',
      name: 'Nadia Putri',
    }),
    [2]
  );

  // Never deletes header row
  assert.deepEqual(findSheetRowIndicesToDelete(rows, { id: 'Response ID' }), []);
});

test('parseAppsScriptDeleteResponse distinguishes deleted, missing row, and legacy script', () => {
  assert.deepEqual(
    parseAppsScriptDeleteResponse(true, JSON.stringify({ ok: true, deleted: true, deletedCount: 1 })),
    { ok: true, deleted: true, unconfiguredDeleteHandler: false, error: undefined }
  );

  const notFound = parseAppsScriptDeleteResponse(
    true,
    JSON.stringify({ ok: true, deleted: false, deletedCount: 0 })
  );
  assert.equal(notFound.deleted, false);
  assert.equal(notFound.unconfiguredDeleteHandler, false);

  const legacy = parseAppsScriptDeleteResponse(true, JSON.stringify({ ok: true }));
  assert.equal(legacy.deleted, false);
  assert.equal(legacy.unconfiguredDeleteHandler, true);

  const invalid = parseAppsScriptDeleteResponse(true, '<html>Sign in</html>');
  assert.equal(invalid.ok, false);
  assert.equal(invalid.deleted, false);

  const denied403 = parseAppsScriptDeleteResponse(false, 'Forbidden', 403, 'https://script.google.com/macros/s/abc/exec');
  assert.equal(denied403.ok, false);
  assert.match(denied403.error ?? '', /HTTP 403/);
  assert.match(denied403.error ?? '', /Anyone/);

  const missing404 = parseAppsScriptDeleteResponse(false, 'Not Found', 404);
  assert.equal(missing404.ok, false);
  assert.match(missing404.error ?? '', /HTTP 404/);

  const wrongUrl405 = parseAppsScriptDeleteResponse(false, 'Method Not Allowed', 405);
  assert.equal(wrongUrl405.ok, false);
  assert.match(wrongUrl405.error ?? '', /HTTP 405/);
  assert.match(wrongUrl405.error ?? '', /\/exec/);

  const server500 = parseAppsScriptDeleteResponse(false, 'Internal Server Error', 500);
  assert.equal(server500.ok, false);
  assert.match(server500.error ?? '', /HTTP 500/);

  const loginRedirect = parseAppsScriptDeleteResponse(
    true,
    '<html>Login</html>',
    200,
    'https://accounts.google.com/v3/signin'
  );
  assert.equal(loginRedirect.ok, false);
  assert.match(loginRedirect.error ?? '', /Anyone/);

  const missingDoPost = parseAppsScriptDeleteResponse(true, 'Script function not found: doPost');
  assert.equal(missingDoPost.ok, false);
  assert.equal(missingDoPost.unconfiguredDeleteHandler, true);
  assert.match(missingDoPost.error ?? '', /doPost/);
});

test('validateGoogleWorkspaceUrl accepts valid Google Sheet and Apps Script HTTPS links only', () => {
  assert.equal(validateGoogleWorkspaceUrl('', 'sheet').valid, true);
  assert.equal(
    validateGoogleWorkspaceUrl('https://docs.google.com/spreadsheets/d/abc123/edit', 'sheet').valid,
    true
  );
  assert.equal(
    validateGoogleWorkspaceUrl('https://script.google.com/home/projects/xyz/edit', 'script').valid,
    true
  );

  // Rejects insecure or non-Google URLs
  assert.equal(
    validateGoogleWorkspaceUrl('http://docs.google.com/spreadsheets/d/abc123/edit', 'sheet').valid,
    false
  );
  assert.equal(validateGoogleWorkspaceUrl('javascript:alert(1)', 'script').valid, false);
  assert.equal(validateGoogleWorkspaceUrl('https://evil.example.com/exec', 'script').valid, false);
});

test('validateAppsScriptWebhookUrl accepts valid /exec Web App URLs and rejects /edit or untrusted links', () => {
  assert.equal(validateAppsScriptWebhookUrl('').valid, true);
  assert.equal(
    validateAppsScriptWebhookUrl(
      '"https://script.google.com/macros/s/AKfycbzgS2g-GOFT_C2Umsz76zRrBRrEbeiB6wZe59K-Q/exec"'
    ).normalized,
    'https://script.google.com/macros/s/AKfycbzgS2g-GOFT_C2Umsz76zRrBRrEbeiB6wZe59K-Q/exec'
  );

  const editUrl = validateAppsScriptWebhookUrl('https://script.google.com/home/projects/xyz/edit');
  assert.equal(editUrl.valid, false);
  assert.match(editUrl.error ?? '', /\/exec/);

  const wrongHost = validateAppsScriptWebhookUrl('https://evil.example.com/macros/s/abc/exec');
  assert.equal(wrongHost.valid, false);

  const nonHttps = validateAppsScriptWebhookUrl('http://script.google.com/macros/s/abc/exec');
  assert.equal(nonHttps.valid, false);
});
