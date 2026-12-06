import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  FormSubmission,
  FormValues,
  SheetsIntegrationMode,
  SubmissionsApiResponse,
} from '../src/types/form.ts';
import {
  escapeSpreadsheetCell,
  formatReadableTimestamp,
  removeSubmissionById,
} from '../src/utils/formValidation.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'submissions.json');

const SEED_SUBMISSIONS: FormSubmission[] = [
  {
    id: 'RES-2404',
    timestamp: 'Dec 6, 2026, 4:35 PM',
    name: 'Nadia Putri Pratama',
    nim: '11261031',
    univ: 'BSI (Bina Sarana Informatika)',
    kelas: '15.1b.28',
    kesanPesan:
      'Kegiatan hari ini sangat bermanfaat dan penyampaian materinya runtut dari awal sampai sesi praktik langsung. Penjelasan studi kasusnya membantu kami memahami alur kerja nyata, dan semoga di pertemuan berikutnya ada lebih banyak latihan kolaboratif antar kelas.',
    syncedToGoogleSheet: true,
    syncTarget: 'local_sheet',
  },
  {
    id: 'RES-2403',
    timestamp: 'Dec 6, 2026, 4:10 PM',
    name: 'Rina Wijaya',
    nim: '21/478291/TK/52690',
    univ: 'Universitas Gadjah Mada',
    kelas: 'TI-B',
    kesanPesan: 'Semoga ke depannya diadakan lebih sering lagi dengan topik praktik yang semakin mendalam.',
    syncedToGoogleSheet: true,
    syncTarget: 'local_sheet',
  },
  {
    id: 'RES-2402',
    timestamp: 'Dec 6, 2026, 3:42 PM',
    name: 'Budi Santoso',
    nim: '13522048',
    univ: 'Institut Teknologi Bandung',
    kelas: 'IF-31',
    kesanPesan: 'Terima kasih untuk sesi hands-on workshopnya!',
    syncedToGoogleSheet: true,
    syncTarget: 'local_sheet',
  },
  {
    id: 'RES-2401',
    timestamp: 'Dec 6, 2026, 3:15 PM',
    name: 'Siti Nurhaliza',
    nim: '2206012345',
    univ: 'Universitas Indonesia',
    kelas: 'CS-A',
    kesanPesan: 'Acaranya seru dan materinya mudah diikuti.',
    syncedToGoogleSheet: true,
    syncTarget: 'local_sheet',
  },
];

let cachedToken: { token: string; expiresAt: number } | null = null;
let cachedSheetTitle: string | null = null;

function getAppsScriptUrl(): string | null {
  const raw = process.env.GOOGLE_APPS_SCRIPT_URL?.trim();
  if (!raw) {
    return null;
  }
  try {
    const parsed = new URL(raw);
    const allowedHost =
      parsed.hostname === 'script.google.com' ||
      parsed.hostname.endsWith('.googleusercontent.com');
    if (parsed.protocol === 'https:' && allowedHost) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getServiceAccountConfig(): {
  spreadsheetId: string;
  email: string;
  privateKey: string;
  sheetName: string;
} | null {
  const spreadsheetId = process.env.GOOGLE_SPREADSHEET_ID?.trim();
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL?.trim();
  const rawKey = process.env.GOOGLE_PRIVATE_KEY?.trim();
  if (!spreadsheetId || !email || !rawKey) {
    return null;
  }
  return {
    spreadsheetId,
    email,
    privateKey: rawKey.replace(/\\n/g, '\n'),
    sheetName: process.env.GOOGLE_SHEET_NAME?.trim() || '',
  };
}

export function getIntegrationMode(): SheetsIntegrationMode {
  if (getServiceAccountConfig()) {
    return 'sheets_api';
  }
  if (getAppsScriptUrl()) {
    return 'apps_script';
  }
  return 'local_sheet';
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(email: string, privateKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && cachedToken.expiresAt > now + 60) {
    return cachedToken.token;
  }

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(
    JSON.stringify({
      iss: email,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    })
  );

  const unsigned = `${header}.${payload}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  signer.end();
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${unsigned}.${signature}`;

  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion,
  });

  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Google OAuth token exchange failed: ${response.status} ${errText}`);
  }

  const data = (await response.json()) as { access_token: string; expires_in?: number };
  cachedToken = {
    token: data.access_token,
    expiresAt: now + (data.expires_in ?? 3600),
  };
  return data.access_token;
}

async function resolveSheetTitle(
  spreadsheetId: string,
  accessToken: string,
  preferredName: string
): Promise<string> {
  if (preferredName) {
    return preferredName;
  }
  if (cachedSheetTitle) {
    return cachedSheetTitle;
  }

  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties.title`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!metaRes.ok) {
    throw new Error(`Failed to fetch spreadsheet metadata: ${metaRes.status}`);
  }
  const metaJson = (await metaRes.json()) as {
    sheets?: Array<{ properties?: { title?: string } }>;
  };
  const firstTitle = metaJson.sheets?.[0]?.properties?.title;
  if (!firstTitle) {
    throw new Error('Spreadsheet does not contain any sheet tabs');
  }
  cachedSheetTitle = firstTitle;
  return firstTitle;
}

async function ensureSheetHeaders(
  spreadsheetId: string,
  sheetTitle: string,
  accessToken: string
): Promise<void> {
  const range = `${sheetTitle}!A1:G1`;
  const checkRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!checkRes.ok) {
    return;
  }
  const data = (await checkRes.json()) as { values?: string[][] };
  if (!data.values || data.values.length === 0 || data.values[0].length === 0) {
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [['Timestamp', 'Response ID', 'Name', 'NIM', 'Univ', 'Kelas', 'Kesan & Pesan']],
        }),
      }
    );
  }
}

async function appendToGoogleSheetsApi(submission: FormSubmission): Promise<string> {
  const config = getServiceAccountConfig();
  if (!config) {
    throw new Error('Service account not configured');
  }

  const accessToken = await getGoogleAccessToken(config.email, config.privateKey);
  const sheetTitle = await resolveSheetTitle(config.spreadsheetId, accessToken, config.sheetName);
  await ensureSheetHeaders(config.spreadsheetId, sheetTitle, accessToken);

  const row = [
    submission.timestamp,
    submission.id,
    escapeSpreadsheetCell(submission.name),
    escapeSpreadsheetCell(submission.nim),
    escapeSpreadsheetCell(submission.univ),
    escapeSpreadsheetCell(submission.kelas),
    escapeSpreadsheetCell(submission.kesanPesan),
  ];

  const appendRange = `${sheetTitle}!A:G`;
  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}/values/${encodeURIComponent(appendRange)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [row] }),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Sheets append failed: ${res.status} ${errText}`);
  }
  return sheetTitle;
}

async function readFromGoogleSheetsApi(): Promise<{
  submissions: FormSubmission[];
  sheetTabName: string;
}> {
  const config = getServiceAccountConfig();
  if (!config) {
    throw new Error('Service account not configured');
  }
  const accessToken = await getGoogleAccessToken(config.email, config.privateKey);
  const sheetTitle = await resolveSheetTitle(config.spreadsheetId, accessToken, config.sheetName);
  const range = `${sheetTitle}!A:G`;

  const res = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}/values/${encodeURIComponent(range)}`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) {
    throw new Error(`Google Sheets read failed: ${res.status}`);
  }
  const data = (await res.json()) as { values?: string[][] };
  const rows = data.values ?? [];
  const dataRows =
    rows.length > 0 && rows[0][0]?.toLowerCase() === 'timestamp' ? rows.slice(1) : rows;

  const submissions: FormSubmission[] = dataRows
    .filter((r) => r.length >= 3 && (r[2] ?? '').trim().length > 0)
    .map((r, index): FormSubmission => ({
      id: r[1] || `ROW-${index + 1}`,
      timestamp: formatReadableTimestamp(r[0] || new Date()),
      name: r[2] || '',
      nim: r[3] || '',
      univ: r[4] || '',
      kelas: r[5] || '',
      kesanPesan: r[6] || '',
      syncedToGoogleSheet: true,
      syncTarget: 'sheets_api' as const,
    }))
    .reverse();

  return { submissions, sheetTabName: sheetTitle };
}

async function appendToAppsScript(submission: FormSubmission): Promise<void> {
  const scriptUrl = getAppsScriptUrl();
  if (!scriptUrl) {
    throw new Error('Apps Script URL not configured');
  }
  const res = await fetch(scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'follow',
    signal: AbortSignal.timeout(4500),
    body: JSON.stringify({
      timestamp: submission.timestamp,
      id: submission.id,
      name: escapeSpreadsheetCell(submission.name),
      nim: escapeSpreadsheetCell(submission.nim),
      univ: escapeSpreadsheetCell(submission.univ),
      kelas: escapeSpreadsheetCell(submission.kelas),
      kesanPesan: escapeSpreadsheetCell(submission.kesanPesan),
    }),
  });
  if (!res.ok) {
    throw new Error(`Apps Script webhook failed: ${res.status}`);
  }
}

async function readLocalSubmissions(): Promise<FormSubmission[]> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed as FormSubmission[];
    }
  } catch {
    // Initialize with deterministic seed data on first run
    await writeLocalSubmissions(SEED_SUBMISSIONS);
    return [...SEED_SUBMISSIONS];
  }
  return [];
}

async function writeLocalSubmissions(items: FormSubmission[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tempFile = path.join(DATA_DIR, `submissions.${process.pid}.${Date.now()}.tmp`);
  await fs.writeFile(tempFile, JSON.stringify(items, null, 2), 'utf-8');
  await fs.rename(tempFile, DATA_FILE);
}

export async function listSubmissions(): Promise<SubmissionsApiResponse> {
  const mode = getIntegrationMode();
  if (mode === 'sheets_api') {
    try {
      const { submissions, sheetTabName } = await readFromGoogleSheetsApi();
      return {
        submissions,
        integrationMode: 'sheets_api',
        sheetsConfigured: true,
        sheetTabName,
      };
    } catch (error) {
      console.error('Falling back to local sheet store after Google Sheets read error:', error);
    }
  }

  const localItems = await readLocalSubmissions();
  const normalized = localItems
    .map((item) => ({
      ...item,
      kesanPesan: typeof item.kesanPesan === 'string' ? item.kesanPesan : '',
      timestamp: formatReadableTimestamp(item.timestamp),
    }))
    .sort((a, b) => {
      const timeA = Date.parse(a.timestamp);
      const timeB = Date.parse(b.timestamp);
      if (!Number.isNaN(timeA) && !Number.isNaN(timeB)) {
        return timeB - timeA;
      }
      return 0;
    });

  return {
    submissions: normalized,
    integrationMode: mode,
    sheetsConfigured: mode !== 'local_sheet',
  };
}

export async function recordSubmission(values: FormValues): Promise<FormSubmission> {
  const mode = getIntegrationMode();
  const id = `RES-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const submission: FormSubmission = {
    id,
    timestamp: formatReadableTimestamp(new Date()),
    name: values.name,
    nim: values.nim,
    univ: values.univ,
    kelas: values.kelas,
    kesanPesan: values.kesanPesan,
    syncedToGoogleSheet: mode !== 'local_sheet',
    syncTarget: mode,
  };

  if (mode === 'sheets_api') {
    try {
      await appendToGoogleSheetsApi(submission);
      submission.syncedToGoogleSheet = true;
    } catch (error) {
      console.error('Google Sheets API append failed, preserving in local sheet store:', error);
      submission.syncedToGoogleSheet = false;
    }
  } else if (mode === 'apps_script') {
    try {
      await appendToAppsScript(submission);
      submission.syncedToGoogleSheet = true;
    } catch (error) {
      console.error('Apps Script webhook failed, preserving in local sheet store:', error);
      submission.syncedToGoogleSheet = false;
    }
  }

  const existing = await readLocalSubmissions();
  existing.unshift(submission);
  await writeLocalSubmissions(existing);

  return submission;
}

async function deleteFromGoogleSheetsApi(id: string): Promise<boolean> {
  const config = getServiceAccountConfig();
  if (!config) {
    return false;
  }
  const accessToken = await getGoogleAccessToken(config.email, config.privateKey);
  const sheetTitle = await resolveSheetTitle(config.spreadsheetId, accessToken, config.sheetName);

  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}?fields=sheets.properties(sheetId,title)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!metaRes.ok) {
    throw new Error(`Failed to fetch spreadsheet metadata: ${metaRes.status}`);
  }
  const metaJson = (await metaRes.json()) as {
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  };
  const sheetProp = metaJson.sheets?.find((s) => s.properties?.title === sheetTitle)?.properties;
  const sheetId = sheetProp?.sheetId;
  if (typeof sheetId !== 'number') {
    return false;
  }

  const valuesRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}/values/${encodeURIComponent(`${sheetTitle}!A:B`)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!valuesRes.ok) {
    throw new Error(`Failed to read spreadsheet rows for delete: ${valuesRes.status}`);
  }
  const valuesJson = (await valuesRes.json()) as { values?: string[][] };
  const rows = valuesJson.values ?? [];
  const rowIndex = rows.findIndex((row) => (row[1] ?? '').trim() === id);
  if (rowIndex <= 0) {
    return false;
  }

  const batchRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(config.spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: rowIndex,
                endIndex: rowIndex + 1,
              },
            },
          },
        ],
      }),
    }
  );
  if (!batchRes.ok) {
    throw new Error(`Google Sheets delete failed: ${batchRes.status}`);
  }
  return true;
}

async function deleteFromAppsScript(id: string): Promise<boolean> {
  const scriptUrl = getAppsScriptUrl();
  if (!scriptUrl) {
    return false;
  }
  const res = await fetch(scriptUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'follow',
    signal: AbortSignal.timeout(4500),
    body: JSON.stringify({ action: 'delete', id }),
  });
  return res.ok;
}

export async function deleteSubmission(
  rawId: string
): Promise<{ deleted: boolean; syncedDeletion: boolean }> {
  const id = rawId.trim();
  if (!id || id.length > 64) {
    return { deleted: false, syncedDeletion: false };
  }

  const mode = getIntegrationMode();
  let syncedDeletion = false;

  if (mode === 'sheets_api') {
    try {
      syncedDeletion = await deleteFromGoogleSheetsApi(id);
    } catch (error) {
      console.error('Google Sheets row delete failed:', error);
    }
  } else if (mode === 'apps_script') {
    try {
      syncedDeletion = await deleteFromAppsScript(id);
    } catch (error) {
      console.error('Apps Script delete webhook failed:', error);
    }
  }

  const existing = await readLocalSubmissions();
  const { next, removed } = removeSubmissionById(existing, id);
  if (removed) {
    await writeLocalSubmissions(next);
  }

  return {
    deleted: removed || syncedDeletion,
    syncedDeletion,
  };
}
