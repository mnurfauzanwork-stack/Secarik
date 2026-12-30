import 'dotenv/config';
import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral signing key fallback held only in memory (never written to disk or .env).
const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// In-memory claimed passcode hash when ADMIN_PASSCODE env var is unset during preview.
let claimedSaltHex: string | null = null;
let claimedHashHex: string | null = null;

// Active bearer sessions (in-memory revocation store).
const activeSessions = new Map<string, number>();

// Simple brute-force throttle keyed by client IP.
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const ATTEMPT_WINDOW_MS = 1000 * 60 * 5;

function getEnvPasscode(): string {
  return (process.env.ADMIN_PASSCODE || '').trim();
}

function isPasscodeConfigured(): boolean {
  return getEnvPasscode().length > 0 || (claimedSaltHex !== null && claimedHashHex !== null);
}

function deriveKey(passcode: string, saltHex: string): Buffer {
  return crypto.scryptSync(passcode, Buffer.from(saltHex, 'hex'), 64);
}

function safeEqualHex(aHex: string, bBuf: Buffer): boolean {
  const aBuf = Buffer.from(aHex, 'hex');
  if (aBuf.length !== bBuf.length) return false;
  return crypto.timingSafeEqual(aBuf, bBuf);
}

function safeEqualStrings(a: string, b: string): boolean {
  const aHash = crypto.createHash('sha256').update(a).digest();
  const bHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(aHash, bHash);
}

function verifyPasscode(candidate: string): boolean {
  const envPass = getEnvPasscode();
  // Configured environment secret always overrides any first-run claimed passcode.
  if (envPass.length > 0) {
    return safeEqualStrings(candidate, envPass);
  }
  if (!claimedSaltHex || !claimedHashHex) {
    return false;
  }
  const derived = deriveKey(candidate, claimedSaltHex);
  return safeEqualHex(claimedHashHex, derived);
}

function issueSessionToken(): string {
  const sessionId = crypto.randomBytes(24).toString('base64url');
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = `${sessionId}.${expiresAt}`;
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const token = `${payload}.${sig}`;
  activeSessions.set(sessionId, expiresAt);
  return token;
}

function validateSessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [sessionId, expiresStr, sig] = parts;
  const expiresAt = Number(expiresStr);
  if (!sessionId || !Number.isFinite(expiresAt) || expiresAt < Date.now()) {
    activeSessions.delete(sessionId);
    return false;
  }
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(`${sessionId}.${expiresStr}`)
    .digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return false;
  const storedExpiry = activeSessions.get(sessionId);
  if (!storedExpiry || storedExpiry < Date.now()) {
    activeSessions.delete(sessionId);
    return false;
  }
  return true;
}

function revokeSessionToken(token: string | undefined): void {
  if (!token) return;
  const sessionId = token.split('.')[0];
  if (sessionId) activeSessions.delete(sessionId);
}

function extractBearer(req: express.Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function clearRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/admin/status', (_req, res) => {
    const envConfigured = getEnvPasscode().length > 0;
    res.json({
      configured: isPasscodeConfigured(),
      source: envConfigured ? 'env' : claimedHashHex ? 'claimed' : 'none',
    });
  });

  app.post('/api/admin/setup', (req, res) => {
    // Only allowed when ADMIN_PASSCODE is unset and no hash has been claimed yet.
    if (isPasscodeConfigured()) {
      res.status(409).json({
        error: 'PIN admin sudah dikonfigurasi. Silakan masuk dengan PIN yang ada.',
      });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 64) {
      res.status(400).json({
        error: 'PIN atau password admin harus terdiri dari 4 hingga 64 karakter.',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = deriveKey(passcode, salt).toString('hex');
    claimedSaltHex = salt;
    claimedHashHex = hash;

    const token = issueSessionToken();
    res.status(201).json({
      token,
      configured: true,
      source: 'claimed',
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({
        error: 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.',
      });
      return;
    }

    if (!isPasscodeConfigured()) {
      res.status(400).json({
        error: 'PIN admin belum diatur. Silakan buat PIN terlebih dahulu.',
      });
      return;
    }

    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode || !verifyPasscode(passcode)) {
      res.status(401).json({
        error: 'PIN atau password admin tidak cocok.',
      });
      return;
    }

    clearRateLimit(ip);
    const token = issueSessionToken();
    res.json({ token });
  });

  app.get('/api/admin/verify', (req, res) => {
    const valid = validateSessionToken(extractBearer(req));
    if (!valid) {
      res.status(401).json({ valid: false });
      return;
    }
    res.json({ valid: true });
  });

  app.post('/api/admin/logout', (req, res) => {
    revokeSessionToken(extractBearer(req));
    res.json({ ok: true });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build belum tersedia.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Secarik server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
