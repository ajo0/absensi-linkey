import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const SESSION_TTL_MS = 1000 * 60 * 60 * 8; // 8 hours

// Ephemeral fallback secret if ADMIN_SESSION_SECRET is not provided in env
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface StoredAdminCredential {
  salt: string;
  hash: string;
  createdAt: string;
}

const failedAttempts = new Map<string, { count: number; blockedUntil: number }>();

function getEnvPassword(): string | null {
  const pw = process.env.ADMIN_PASSWORD;
  if (typeof pw === 'string' && pw.trim().length > 0) {
    return pw.trim();
  }
  return null;
}

async function readStoredCredential(): Promise<StoredAdminCredential | null> {
  try {
    const raw = await fs.readFile(AUTH_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<StoredAdminCredential>;
    if (
      typeof parsed.salt === 'string' &&
      typeof parsed.hash === 'string' &&
      parsed.salt.length > 0 &&
      parsed.hash.length > 0
    ) {
      return {
        salt: parsed.salt,
        hash: parsed.hash,
        createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function hashPasswordScrypt(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function safeEqualHex(hexA: string, hexB: string): boolean {
  const bufA = Buffer.from(hexA, 'hex');
  const bufB = Buffer.from(hexB, 'hex');
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function getAdminAuthStatus(): Promise<{
  needsSetup: boolean;
  envConfigured: boolean;
}> {
  const envPassword = getEnvPassword();
  if (envPassword) {
    return { needsSetup: false, envConfigured: true };
  }
  const stored = await readStoredCredential();
  return { needsSetup: stored === null, envConfigured: false };
}

export async function claimInitialAdminPassword(password: string): Promise<{
  ok: boolean;
  error?: string;
}> {
  if (getEnvPassword()) {
    return { ok: false, error: 'Kata sandi admin sudah dikonfigurasi di server.' };
  }

  const trimmed = password.trim();
  if (trimmed.length < 6 || trimmed.length > 128) {
    return { ok: false, error: 'Kata sandi harus terdiri dari 6 hingga 128 karakter.' };
  }

  await fs.mkdir(DATA_DIR, { recursive: true });
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPasswordScrypt(trimmed, salt);
  const record: StoredAdminCredential = {
    salt,
    hash,
    createdAt: new Date().toISOString(),
  };

  try {
    // Atomic exclusive create prevents race conditions on one-time setup
    const handle = await fs.open(AUTH_FILE, 'wx');
    try {
      await handle.writeFile(JSON.stringify(record, null, 2), 'utf-8');
    } finally {
      await handle.close();
    }
    return { ok: true };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === 'EEXIST') {
      return { ok: false, error: 'Kata sandi admin sudah pernah dibuat.' };
    }
    throw err;
  }
}

export async function verifyAdminPassword(
  password: string,
  clientIp: string
): Promise<{ ok: boolean; error?: string; status?: number }> {
  const now = Date.now();
  const attempt = failedAttempts.get(clientIp);
  if (attempt && attempt.blockedUntil > now) {
    return {
      ok: false,
      status: 429,
      error: 'Terlalu banyak percobaan masuk yang gagal. Silakan tunggu satu menit lalu coba lagi.',
    };
  }

  const envPassword = getEnvPassword();
  let matched = false;

  if (envPassword) {
    matched = safeEqualStrings(password, envPassword);
  } else {
    const stored = await readStoredCredential();
    if (!stored) {
      return {
        ok: false,
        status: 400,
        error: 'Kata sandi admin belum diatur.',
      };
    }
    const candidateHash = hashPasswordScrypt(password, stored.salt);
    matched = safeEqualHex(candidateHash, stored.hash);
  }

  if (!matched) {
    const nextCount = (attempt?.count ?? 0) + 1;
    failedAttempts.set(clientIp, {
      count: nextCount,
      blockedUntil: nextCount >= 5 ? now + 60_000 : 0,
    });
    return { ok: false, status: 401, error: 'Kata sandi admin salah.' };
  }

  failedAttempts.delete(clientIp);
  return { ok: true };
}

export function issueAdminToken(): { token: string; expiresAt: number } {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', exp: expiresAt, nonce })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return { token: `${payload}.${sig}`, expiresAt };
}

export function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) {
    return false;
  }
  const [payload, sig] = parts;
  if (!payload || !sig) {
    return false;
  }

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');

  const bufA = Buffer.from(sig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return false;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      role?: string;
      exp?: number;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

export function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autentikasi admin diperlukan.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!verifyAdminToken(token)) {
    res.status(401).json({ error: 'Sesi admin berakhir atau tidak valid. Silakan masuk kembali.' });
    return;
  }
  next();
}
