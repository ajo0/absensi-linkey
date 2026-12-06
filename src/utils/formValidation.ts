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
