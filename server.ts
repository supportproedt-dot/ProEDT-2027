import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Rate limit: 5 support emails per 10 minutes per IP
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const hits = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (hits.length >= RATE_MAX) {
    rateBuckets.set(ip, hits);
    return true;
  }
  hits.push(now);
  rateBuckets.set(ip, hits);
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets.entries()) {
      const fresh = v.filter((t) => now - t < RATE_WINDOW_MS);
      if (fresh.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, fresh);
    }
  }
  return false;
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || '').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = process.env.SMTP_PASS || '';
  const from = (process.env.SMTP_FROM || user).trim();
  const to = (process.env.SUPPORT_TO_EMAIL || user).trim();

  const configured = Boolean(host && port > 0 && port <= 65535 && user && pass && from && to);
  return { configured, host, port, secure, user, pass, from, to };
}

function stripHeaderCtl(input: unknown, maxLen: number): string {
  return String(input ?? '')
    .replace(/[\r\n\0]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const SAFE_EXT_RE = /\.(pdf|png|jpe?g|webp|txt|csv|doc|docx|odt|xls|xlsx|ods|ppt|pptx|zip)$/i;
const MAX_ATTACHMENTS = 5;
const MAX_TOTAL_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB

interface IncomingAttachment {
  filename?: unknown;
  contentBase64?: unknown;
  contentType?: unknown;
}

function sanitizeAttachments(raw: unknown): Array<{
  filename: string;
  content: Buffer;
  contentType?: string;
}> {
  if (!Array.isArray(raw)) return [];
  const safe: Array<{ filename: string; content: Buffer; contentType?: string }> = [];
  let totalBytes = 0;

  for (const entry of raw.slice(0, MAX_ATTACHMENTS) as IncomingAttachment[]) {
    const rawName = stripHeaderCtl(entry?.filename, 120).replace(/[\\/]/g, '_');
    if (!rawName || !SAFE_EXT_RE.test(rawName)) continue;
    if (typeof entry?.contentBase64 !== 'string' || !entry.contentBase64.trim()) continue;
    const cleaned = entry.contentBase64.replace(/^data:[^;]+;base64,/i, '').trim();
    const buf = Buffer.from(cleaned, 'base64');
    if (buf.length === 0) continue;
    if (totalBytes + buf.length > MAX_TOTAL_ATTACHMENT_BYTES) continue;
    totalBytes += buf.length;
    const ct = typeof entry?.contentType === 'string'
      ? stripHeaderCtl(entry.contentType, 80)
      : undefined;
    safe.push({
      filename: rawName,
      content: buf,
      contentType: ct && /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(ct) ? ct : undefined,
    });
  }
  return safe;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/support/status', (_req: Request, res: Response) => {
    const cfg = getSmtpConfig();
    res.json({ configured: cfg.configured });
  });

  app.post('/api/support/send', async (req: Request, res: Response) => {
    const cfg = getSmtpConfig();
    if (!cfg.configured) {
      res.status(503).json({
        ok: false,
        configured: false,
        error: 'Le serveur SMTP n’est pas encore configuré.',
      });
      return;
    }

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        ok: false,
        error: 'Trop de requêtes. Veuillez patienter quelques minutes avant de réessayer.',
      });
      return;
    }

    const payload = req.body as Record<string, unknown> | undefined;
    const type = payload?.type === 'reply' ? 'reply' : payload?.type === 'new_ticket' ? 'new_ticket' : null;
    if (!type) {
      res.status(400).json({ ok: false, error: 'Type de message invalide.' });
      return;
    }

    const ticketCode = stripHeaderCtl(payload?.ticketCode, 40);
    const subject = stripHeaderCtl(payload?.subject, 180);
    const bodyText = String(payload?.body ?? '').trim().slice(0, 10000);
    const userEmail = stripHeaderCtl(payload?.email, 160);
    const firstName = stripHeaderCtl(payload?.firstName, 80);
    const lastName = stripHeaderCtl(payload?.lastName, 80);
    const category = stripHeaderCtl(payload?.category, 80);
    const authorName = stripHeaderCtl(payload?.authorName, 120);

    if (!ticketCode || !subject || !bodyText || !EMAIL_RE.test(userEmail)) {
      res.status(400).json({
        ok: false,
        error: 'Champs obligatoires manquants ou adresse e-mail invalide.',
      });
      return;
    }

    const attachments = sanitizeAttachments(payload?.attachments);

    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: {
        user: cfg.user,
        pass: cfg.pass,
      },
      connectionTimeout: 10000,
      socketTimeout: 15000,
    });

    try {
      if (type === 'new_ticket') {
        const senderLabel = [firstName, lastName].filter(Boolean).join(' ') || userEmail;
        const htmlBody = `
          <div style="font-family:sans-serif;max-width:640px;color:#0f172a">
            <h2 style="margin:0 0 8px">Nouveau ticket support — ${escapeHtml(ticketCode)}</h2>
            <p style="margin:0 0 12px;color:#475569;font-size:13px">
              <strong>De :</strong> ${escapeHtml(senderLabel)} (${escapeHtml(userEmail)})<br/>
              <strong>Catégorie :</strong> ${escapeHtml(category || 'Non précisée')}<br/>
              <strong>Objet :</strong> ${escapeHtml(subject)}
            </p>
            <div style="padding:14px;border:1px solid #cbd5e1;border-radius:8px;white-space:pre-wrap;font-size:14px;background:#f8fafc">${escapeHtml(bodyText)}</div>
          </div>
        `;
        await transporter.sendMail({
          from: `"Support ProEDT 2027" <${cfg.from}>`,
          to: cfg.to,
          replyTo: userEmail,
          subject: `[${ticketCode}] ${subject}`,
          text: `Ticket ${ticketCode}\nDe : ${senderLabel} (${userEmail})\nCatégorie : ${category}\nObjet : ${subject}\n\n${bodyText}`,
          html: htmlBody,
          attachments,
        });
      } else {
        const senderLabel = authorName || 'Support ProEDT 2027';
        const htmlBody = `
          <div style="font-family:sans-serif;max-width:640px;color:#0f172a">
            <h2 style="margin:0 0 8px">Réponse à votre ticket ${escapeHtml(ticketCode)}</h2>
            <p style="margin:0 0 12px;color:#475569;font-size:13px">
              <strong>Objet :</strong> ${escapeHtml(subject)}<br/>
              <strong>Réponse de :</strong> ${escapeHtml(senderLabel)}
            </p>
            <div style="padding:14px;border:1px solid #cbd5e1;border-radius:8px;white-space:pre-wrap;font-size:14px;background:#f8fafc">${escapeHtml(bodyText)}</div>
            <p style="margin:14px 0 0;color:#64748b;font-size:12px">Vous pouvez suivre ce ticket directement depuis la page Support de ProEDT 2027.</p>
          </div>
        `;
        await transporter.sendMail({
          from: `"Support ProEDT 2027" <${cfg.from}>`,
          to: userEmail,
          replyTo: cfg.to,
          subject: `Re: [${ticketCode}] ${subject}`,
          text: `Réponse de ${senderLabel} concernant votre ticket ${ticketCode} (${subject}) :\n\n${bodyText}`,
          html: htmlBody,
        });
      }

      res.json({ ok: true, configured: true });
    } catch (err) {
      console.error('[SMTP] Send failed:', err instanceof Error ? err.message : 'unknown error');
      res.status(502).json({
        ok: false,
        configured: true,
        error: 'Échec de l’envoi e-mail via le serveur SMTP.',
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ProEDT server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
