import type { FormErrors, FormField, FormSubmission, FormValues } from '../types/form.ts';

export const EMPTY_FORM_VALUES: FormValues = {
  name: '',
  nim: '',
  univ: '',
  kelas: '',
  kesanPesan: '',
};

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;
const MULTILINE_CONTROL_CHARS_RE = /[\u0000-\u0009\u000B-\u001F\u007F]/g;
const VALID_NIM_RE = /^[A-Za-z0-9.\-/\s]+$/;
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function cleanInputText(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value.replace(CONTROL_CHARS_RE, '').trim();
}

export function cleanMultilineText(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value
    .replace(/\r\n?/g, '\n')
    .replace(MULTILINE_CONTROL_CHARS_RE, '')
    .trim();
}

export function normalizeFormValues(raw: Partial<Record<FormField, unknown>>): FormValues {
  return {
    name: cleanInputText(raw.name),
    nim: cleanInputText(raw.nim),
    univ: cleanInputText(raw.univ),
    kelas: cleanInputText(raw.kelas),
    kesanPesan: cleanMultilineText(raw.kesanPesan),
  };
}

export function validateField(field: FormField, rawValue: string): string | undefined {
  const value = field === 'kesanPesan' ? cleanMultilineText(rawValue) : cleanInputText(rawValue);

  switch (field) {
    case 'name': {
      if (value.length === 0) {
        return 'Nama wajib diisi. Masukkan nama lengkapmu.';
      }
      if (value.length < 2) {
        return 'Nama harus terdiri dari minimal 2 karakter.';
      }
      if (value.length > 100) {
        return 'Nama maksimal 100 karakter.';
      }
      return undefined;
    }
    case 'nim': {
      if (value.length === 0) {
        return undefined;
      }
      if (value.length > 40) {
        return 'NIM maksimal 40 karakter.';
      }
      if (!VALID_NIM_RE.test(value)) {
        return 'NIM hanya boleh berisi huruf, angka, titik, tanda hubung, atau garis miring.';
      }
      return undefined;
    }
    case 'univ': {
      if (value.length === 0) {
        return undefined;
      }
      if (value.length > 120) {
        return 'Nama universitas maksimal 120 karakter.';
      }
      return undefined;
    }
    case 'kelas': {
      if (value.length === 0) {
        return undefined;
      }
      if (value.length > 60) {
        return 'Kelas maksimal 60 karakter.';
      }
      return undefined;
    }
    case 'kesanPesan': {
      if (value.length === 0) {
        return undefined;
      }
      if (value.length > 500) {
        return 'Kesan & Pesan maksimal 500 karakter.';
      }
      return undefined;
    }
  }
}

export function validateForm(raw: Partial<Record<FormField, unknown>>): {
  valid: boolean;
  errors: FormErrors;
  normalized: FormValues;
} {
  const normalized = normalizeFormValues(raw);
  const errors: FormErrors = {};

  const fields: FormField[] = ['name', 'nim', 'univ', 'kelas', 'kesanPesan'];
  for (const field of fields) {
    const error = validateField(field, normalized[field]);
    if (error) {
      errors[field] = error;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized,
  };
}

export function hasAnyFormInput(values: FormValues): boolean {
  return (
    values.name.trim().length > 0 ||
    values.nim.trim().length > 0 ||
    values.univ.trim().length > 0 ||
    values.kelas.trim().length > 0 ||
    values.kesanPesan.trim().length > 0
  );
}

export function escapeSpreadsheetCell(value: string): string {
  const cleaned = cleanMultilineText(value);
  if (!cleaned) {
    return '';
  }
  return FORMULA_PREFIX_RE.test(cleaned) ? `'${cleaned}` : cleaned;
}

export function sanitizeCsvCell(value: string): string {
  const safe = escapeSpreadsheetCell(value);
  const quoted = safe.replace(/"/g, '""');
  return `"${quoted}"`;
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}|$)/;

export function formatReadableTimestamp(
  input: Date | string = new Date(),
  timeZone: string = 'Asia/Jakarta'
): string {
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      return '';
    }
    if (!ISO_DATE_RE.test(trimmed)) {
      return trimmed;
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return trimmed;
    }
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone,
    }).format(parsed);
  }

  if (Number.isNaN(input.getTime())) {
    return '';
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  }).format(input);
}

export function buildCsvDocument(submissions: FormSubmission[]): string {
  const headers = [
    'Timestamp',
    'Response ID',
    'Name',
    'NIM',
    'Univ',
    'Kelas',
    'Kesan & Pesan',
    'Sync Mode',
  ];
  const lines = [
    headers.map((h) => sanitizeCsvCell(h)).join(','),
    ...submissions.map((item) =>
      [
        formatReadableTimestamp(item.timestamp),
        item.id,
        item.name,
        item.nim,
        item.univ,
        item.kelas,
        item.kesanPesan ?? '',
        item.syncTarget,
      ]
        .map((cell) => sanitizeCsvCell(cell))
        .join(',')
    ),
  ];
  return lines.join('\r\n');
}

export function filterSubmissions(submissions: FormSubmission[], query: string): FormSubmission[] {
  const q = cleanInputText(query).toLowerCase();
  if (!q) {
    return submissions;
  }
  return submissions.filter((item) => {
    return (
      item.name.toLowerCase().includes(q) ||
      item.nim.toLowerCase().includes(q) ||
      item.univ.toLowerCase().includes(q) ||
      item.kelas.toLowerCase().includes(q) ||
      (item.kesanPesan ?? '').toLowerCase().includes(q) ||
      item.id.toLowerCase().includes(q)
    );
  });
}

export function removeSubmissionById(
  submissions: FormSubmission[],
  id: string
): { next: FormSubmission[]; removed: boolean } {
  const targetId = cleanInputText(id);
  if (!targetId) {
    return { next: submissions, removed: false };
  }
  const next = submissions.filter((item) => item.id !== targetId);
  return {
    next,
    removed: next.length < submissions.length,
  };
}

export function formatSheetRange(sheetTitle: string, range: string): string {
  const escaped = sheetTitle.replace(/'/g, "''");
  return `'${escaped}'!${range}`;
}

export function findSheetRowIndicesToDelete(
  rows: string[][],
  target: { id: string; name?: string; timestamp?: string }
): number[] {
  const targetId = cleanInputText(target.id);
  const targetName = cleanInputText(target.name ?? '');
  const targetTimestamp = cleanInputText(target.timestamp ?? '');
  if (!targetId || rows.length === 0) {
    return [];
  }

  const headerRow = rows[0] ?? [];
  const normalizedHeaders = headerRow.map((cell) => cleanInputText(cell).toLowerCase());
  const hasHeader = normalizedHeaders.some((h) =>
    ['timestamp', 'waktu', 'response id', 'id', 'name', 'nama'].includes(h)
  );
  const startIndex = hasHeader ? 1 : 0;
  const idColIndex = hasHeader
    ? normalizedHeaders.findIndex((h) => h === 'response id' || h === 'id')
    : -1;
  const timestampColIndex = hasHeader
    ? normalizedHeaders.findIndex((h) => h === 'timestamp' || h === 'waktu')
    : 0;
  const nameColIndex = hasHeader
    ? normalizedHeaders.findIndex((h) => h === 'name' || h === 'nama')
    : 2;

  const idMatches: number[] = [];
  for (let i = rows.length - 1; i >= startIndex; i -= 1) {
    const row = rows[i] ?? [];
    if (idColIndex >= 0 && cleanInputText(row[idColIndex]) === targetId) {
      idMatches.push(i);
      continue;
    }
    if (row.some((cell) => cleanInputText(cell) === targetId)) {
      idMatches.push(i);
    }
  }
  if (idMatches.length > 0) {
    return idMatches;
  }

  if (!targetName || !targetTimestamp) {
    return [];
  }

  const fallbackMatches: number[] = [];
  const tsCol = timestampColIndex >= 0 ? timestampColIndex : 0;
  const nmCol = nameColIndex >= 0 ? nameColIndex : 2;
  for (let i = rows.length - 1; i >= startIndex; i -= 1) {
    const row = rows[i] ?? [];
    const rowTimestamp = formatReadableTimestamp(cleanInputText(row[tsCol]));
    const rowName = cleanInputText(row[nmCol]);
    if (
      rowName === targetName &&
      rowTimestamp === formatReadableTimestamp(targetTimestamp)
    ) {
      fallbackMatches.push(i);
    }
  }
  return fallbackMatches;
}

export function parseAppsScriptDeleteResponse(
  statusOk: boolean,
  rawBody: string,
  statusCode?: number,
  finalUrl?: string
): { ok: boolean; deleted: boolean; unconfiguredDeleteHandler: boolean; error?: string } {
  const lowerUrl = (finalUrl ?? '').toLowerCase();
  if (lowerUrl.includes('accounts.google.com')) {
    return {
      ok: false,
      deleted: false,
      unconfiguredDeleteHandler: false,
      error:
        'Webhook Google Apps Script meminta login Google. Ubah akses Web App menjadi "Anyone" (Siapa saja) lalu deploy ulang.',
    };
  }

  if (!statusOk) {
    let detail = 'Webhook Google Apps Script gagal merespons.';
    if (statusCode === 401 || statusCode === 403) {
      detail = `Webhook Google Apps Script menolak akses (HTTP ${statusCode}). Pastikan akses Web App diatur ke "Anyone" (Siapa saja) dan menggunakan URL /exec.`;
    } else if (statusCode === 404) {
      detail =
        'URL Webhook Google Apps Script tidak ditemukan (HTTP 404). Periksa kembali GOOGLE_APPS_SCRIPT_URL di Secrets (gunakan URL /exec yang aktif).';
    } else if (statusCode === 405) {
      detail =
        'URL Google Apps Script tidak mendukung POST (HTTP 405). Pastikan memakai URL Web App (/exec), bukan URL editor (/edit).';
    } else if (typeof statusCode === 'number' && statusCode >= 500) {
      detail = `Server Google Apps Script error (HTTP ${statusCode}). Periksa fungsi doPost(e) di Apps Script.`;
    } else if (typeof statusCode === 'number' && statusCode > 0) {
      detail = `Webhook Google Apps Script gagal merespons (HTTP ${statusCode}).`;
    }
    return {
      ok: false,
      deleted: false,
      unconfiguredDeleteHandler: false,
      error: detail,
    };
  }

  const trimmed = rawBody.trim();
  if (!trimmed) {
    return {
      ok: false,
      deleted: false,
      unconfiguredDeleteHandler: false,
      error: 'Respons Google Apps Script kosong.',
    };
  }

  try {
    const parsed = JSON.parse(trimmed) as {
      ok?: unknown;
      deleted?: unknown;
      deletedCount?: unknown;
      error?: unknown;
    };

    if (parsed.ok === false) {
      return {
        ok: false,
        deleted: false,
        unconfiguredDeleteHandler: false,
        error:
          typeof parsed.error === 'string' && parsed.error
            ? parsed.error
            : 'Google Apps Script menolak permintaan hapus.',
      };
    }

    if (parsed.ok === true) {
      const hasDeleteField =
        typeof parsed.deleted === 'boolean' || typeof parsed.deletedCount === 'number';
      if (!hasDeleteField) {
        return {
          ok: true,
          deleted: false,
          unconfiguredDeleteHandler: true,
          error:
            'Skrip Google Apps Script belum memiliki handler hapus (action: "delete"). Perbarui skrip lalu deploy versi baru.',
        };
      }
      const deleted =
        parsed.deleted === true ||
        (typeof parsed.deletedCount === 'number' && parsed.deletedCount > 0);
      return {
        ok: true,
        deleted,
        unconfiguredDeleteHandler: false,
        error: deleted ? undefined : 'Baris dengan ID tersebut tidak ditemukan di Google Sheets.',
      };
    }

    return {
      ok: false,
      deleted: false,
      unconfiguredDeleteHandler: false,
      error: 'Format respons Google Apps Script tidak dikenali.',
    };
  } catch {
    if (trimmed.includes('Script function not found: doPost')) {
      return {
        ok: false,
        deleted: false,
        unconfiguredDeleteHandler: true,
        error: 'Fungsi doPost(e) tidak ditemukan di Google Apps Script. Salin ulang skrip lalu deploy ulang.',
      };
    }
    if (/accounts\.google\.com|ServiceLogin/i.test(trimmed)) {
      return {
        ok: false,
        deleted: false,
        unconfiguredDeleteHandler: false,
        error:
          'Google Apps Script meminta login Google. Ubah akses Web App menjadi "Anyone" (Siapa saja).',
      };
    }
    return {
      ok: false,
      deleted: false,
      unconfiguredDeleteHandler: false,
      error: 'Google Apps Script tidak mengembalikan JSON yang valid (periksa izin akses Web App).',
    };
  }
}

export function validateGoogleWorkspaceUrl(
  raw: unknown,
  kind: 'sheet' | 'script'
): { valid: boolean; normalized: string; error?: string } {
  const cleaned = cleanInputText(raw);
  if (!cleaned) {
    return { valid: true, normalized: '' };
  }
  if (cleaned.length > 500) {
    return {
      valid: false,
      normalized: '',
      error: 'Tautan terlalu panjang (maksimal 500 karakter).',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return {
      valid: false,
      normalized: '',
      error:
        kind === 'sheet'
          ? 'Masukkan URL Google Sheet yang valid (https://docs.google.com/spreadsheets/...).'
          : 'Masukkan URL Google Apps Script yang valid (https://script.google.com/...).',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalized: '',
      error: 'Tautan harus menggunakan HTTPS.',
    };
  }

  if (kind === 'sheet') {
    if (
      parsed.hostname !== 'docs.google.com' ||
      !parsed.pathname.startsWith('/spreadsheets/')
    ) {
      return {
        valid: false,
        normalized: '',
        error: 'Link Sheet harus berasal dari https://docs.google.com/spreadsheets/...',
      };
    }
  } else if (parsed.hostname !== 'script.google.com') {
    return {
      valid: false,
      normalized: '',
      error: 'Link Apps Script harus berasal dari https://script.google.com/...',
    };
  }

  return { valid: true, normalized: parsed.toString() };
}

export function validateAppsScriptWebhookUrl(
  raw: unknown
): { valid: boolean; normalized: string; error?: string } {
  const cleaned = cleanInputText(raw).replace(/^["']|["']$/g, '').trim();
  if (!cleaned) {
    return { valid: true, normalized: '' };
  }
  if (cleaned.length > 500) {
    return {
      valid: false,
      normalized: '',
      error: 'URL Webhook terlalu panjang (maksimal 500 karakter).',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return {
      valid: false,
      normalized: '',
      error: 'Masukkan URL Web App Apps Script yang valid (https://script.google.com/macros/s/.../exec).',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalized: '',
      error: 'URL Webhook harus menggunakan HTTPS.',
    };
  }

  if (parsed.hostname !== 'script.google.com') {
    return {
      valid: false,
      normalized: '',
      error: 'URL Webhook harus berasal dari https://script.google.com/...',
    };
  }

  if (parsed.pathname.endsWith('/edit') || parsed.pathname.includes('/home/projects/')) {
    return {
      valid: false,
      normalized: '',
      error: 'Itu tautan editor (/edit). Gunakan URL hasil Deploy → Web app yang berakhiran /exec.',
    };
  }

  if (!parsed.pathname.startsWith('/macros/s/') || !parsed.pathname.endsWith('/exec')) {
    return {
      valid: false,
      normalized: '',
      error: 'Format URL Webhook harus seperti https://script.google.com/macros/s/.../exec.',
    };
  }

  return { valid: true, normalized: parsed.toString() };
}
