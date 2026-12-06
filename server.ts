import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { buildCsvDocument, validateForm } from './src/utils/formValidation.ts';
import {
  claimInitialAdminPassword,
  getAdminAuthStatus,
  issueAdminToken,
  requireAdminAuth,
  verifyAdminPassword,
} from './server/adminAuth.ts';
import {
  deleteSubmission,
  getIntegrationMode,
  listSubmissions,
  recordSubmission,
} from './server/googleSheets.ts';

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const port = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req, res) => {
    const mode = getIntegrationMode();
    res.json({
      ok: true,
      integrationMode: mode,
      sheetsConfigured: mode !== 'local_sheet',
    });
  });

  app.get('/api/admin/status', async (_req, res) => {
    try {
      const status = await getAdminAuthStatus();
      res.json(status);
    } catch (error) {
      console.error('Failed to read admin status:', error);
      res.status(500).json({ error: 'Tidak dapat memeriksa konfigurasi admin.' });
    }
  });

  app.post('/api/admin/setup', async (req, res) => {
    try {
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const result = await claimInitialAdminPassword(password);
      if (!result.ok) {
        res.status(400).json({ error: result.error || 'Tidak dapat menyimpan kata sandi admin.' });
        return;
      }
      const session = issueAdminToken();
      res.status(201).json(session);
    } catch (error) {
      console.error('Failed to claim admin password:', error);
      res.status(500).json({ error: 'Tidak dapat mengatur kata sandi admin.' });
    }
  });

  app.post('/api/admin/login', async (req, res) => {
    try {
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      const verification = await verifyAdminPassword(password, clientIp);
      if (!verification.ok) {
        res.status(verification.status || 401).json({
          error: verification.error || 'Kata sandi admin salah.',
        });
        return;
      }
      const session = issueAdminToken();
      res.json(session);
    } catch (error) {
      console.error('Admin login error:', error);
      res.status(500).json({ error: 'Tidak dapat memverifikasi kata sandi admin.' });
    }
  });

  // Public zero-login submission endpoint for form respondents
  app.post('/api/submissions', async (req, res) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const validation = validateForm(body);
      if (!validation.valid) {
        res.status(400).json({
          error: 'Harap lengkapi semua kolom wajib dengan benar.',
          errors: validation.errors,
        });
        return;
      }

      const submission = await recordSubmission(validation.normalized);
      const integrationMode = getIntegrationMode();
      res.status(201).json({
        submission,
        integrationMode,
        message: 'Respons kamu berhasil dicatat.',
      });
    } catch (error) {
      console.error('Failed to save submission:', error);
      res.status(500).json({ error: 'Tidak dapat menyimpan respons. Silakan coba lagi.' });
    }
  });

  // Protected Admin-only spreadsheet read & export routes
  app.get('/api/submissions', requireAdminAuth, async (_req, res) => {
    try {
      const payload = await listSubmissions();
      res.json(payload);
    } catch (error) {
      console.error('Failed to read submissions:', error);
      res.status(500).json({ error: 'Tidak dapat memuat data respons spreadsheet saat ini.' });
    }
  });

  app.get('/api/submissions/export', requireAdminAuth, async (_req, res) => {
    try {
      const payload = await listSubmissions();
      const csv = buildCsvDocument(payload.submissions);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="linkey-absensi-respons.csv"');
      res.send(csv);
    } catch (error) {
      console.error('Failed to export CSV:', error);
      res.status(500).json({ error: 'Tidak dapat mengekspor data spreadsheet.' });
    }
  });

  app.delete('/api/submissions/:id', requireAdminAuth, async (req, res) => {
    try {
      const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
      if (!id) {
        res.status(400).json({ error: 'ID respons wajib diisi.' });
        return;
      }
      const result = await deleteSubmission(id);
      if (!result.deleted) {
        res.status(404).json({ error: 'Respons tidak ditemukan.' });
        return;
      }
      res.json({ ok: true, id, syncedDeletion: result.syncedDeletion });
    } catch (error) {
      console.error('Failed to delete submission:', error);
      res.status(500).json({ error: 'Tidak dapat menghapus respons. Silakan coba lagi.' });
    }
  });

  app.all('/api/*splat', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      express.static(distDir, {
        maxAge: '7d',
        setHeaders(res, filePath) {
          if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*splat', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: { server: httpServer },
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
