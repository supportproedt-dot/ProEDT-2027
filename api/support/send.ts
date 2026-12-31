import type { IncomingMessage, ServerResponse } from 'http';
import nodemailer from 'nodemailer';

type ReqWithBody = IncomingMessage & {
  body?: unknown;
  socket: { remoteAddress?: string };
};

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 5;
const rateBuckets = new Map<string, number[]>();

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
const SAFE_EXT_RE = /\.(pdf|png|jpe?g|webp|txt|csv|doc|docx|odt|xls|xlsx|ods|ppt|pptx|zip)$/i;
const MAX_ATTACHMENTS = 5;
const MAX_TOTAL_ATTACHMENT_BYTES = 2 * 1024 * 1024;

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

function getSmtpConfig() {
  const host = (process.env.SMTP_HOST || '').trim();
  const portRaw = (process.env.SMTP_PORT || '').trim();
  const port = portRaw ? Number(portRaw) : 587;
  const secure =
    String(process.env.SMTP_SECURE || '').trim().toLowerCase() === 'true' || port === 465;
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  const from = (process.env.SMTP_FROM || user).trim();
  const to = (process.env.SUPPORT_TO_EMAIL || user).trim();

  const missing: string[] = [];
  if (!host) missing.push('SMTP_HOST');
  if (!port || Number.isNaN(port) || port <= 0 || port > 65535) missing.push('SMTP_PORT');
  if (!user) missing.push('SMTP_USER');
  if (!pass) missing.push('SMTP_PASS');

  return {
    configured: missing.length === 0 && Boolean(from && to),
    missing,
    host,
    port: Number.isNaN(port) || port <= 0 ? 587 : port,
    secure,
    user,
    pass,
    from,
    to,
  };
}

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

function sanitizeAttachments(raw: unknown): Array<{
  filename: string;
  content: Buffer;
  contentType?: string;
}> {
  if (!Array.isArray(raw)) return [];
  const safe: Array<{ filename: string; content: Buffer; contentType?: string }> = [];
  let totalBytes = 0;

  for (const entry of raw.slice(0, MAX_ATTACHMENTS) as Array<Record<string, unknown>>) {
    const rawName = stripHeaderCtl(entry?.filename, 120).replace(/[\\/]/g, '_');
    if (!rawName || !SAFE_EXT_RE.test(rawName)) continue;
    if (typeof entry?.contentBase64 !== 'string' || !entry.contentBase64.trim()) continue;
    const cleaned = entry.contentBase64.replace(/^data:[^;]+;base64,/i, '').trim();
    const buf = Buffer.from(cleaned, 'base64');
    if (buf.length === 0) continue;
    if (totalBytes + buf.length > MAX_TOTAL_ATTACHMENT_BYTES) continue;
    totalBytes += buf.length;
    const ct =
      typeof entry?.contentType === 'string' ? stripHeaderCtl(entry.contentType, 80) : undefined;
    safe.push({
      filename: rawName,
      content: buf,
      contentType: ct && /^[a-z0-9.+-]+\/[a-z0-9.+-]+$/i.test(ct) ? ct : undefined,
    });
  }
  return safe;
}

function classifySmtpError(err: unknown): { code: string; message: string } {
  const e = err as { code?: string; responseCode?: number; message?: string };
  const msg = String(e?.message || '').toLowerCase();
  const code = String(e?.code || '').toUpperCase();
  const respCode = Number(e?.responseCode || 0);

  if (
    code === 'EAUTH' ||
    respCode === 535 ||
    respCode === 534 ||
    respCode === 530 ||
    msg.includes('invalid login') ||
    msg.includes('authentication') ||
    msg.includes('username and password not accepted')
  ) {
    return {
      code: 'auth_failed',
      message:
        'Identifiants SMTP refusés (pour Gmail, utilisez un mot de passe d’application Google à 16 caractères).',
    };
  }
  if (
    code === 'ETIMEDOUT' ||
    code === 'ECONNRESET' ||
    code === 'ESOCKET' ||
    msg.includes('timeout') ||
    msg.includes('greeting never received')
  ) {
    return {
      code: 'timeout',
      message:
        'Connexion interrompue ou délai dépassé vers le serveur SMTP (vérifiez SMTP_PORT : 587 avec SECURE=false, ou 465 avec SECURE=true).',
    };
  }
  if (
    code === 'ENOTFOUND' ||
    code === 'EDNS' ||
    code === 'EAI_AGAIN' ||
    code === 'ECONNREFUSED' ||
    code === 'ECONNECTION' ||
    code === 'EHOSTUNREACH' ||
    code === 'ENETUNREACH'
  ) {
    return {
      code: 'connection_failed',
      message:
        'Impossible de joindre le serveur SMTP depuis cet environnement (vérifiez SMTP_HOST et SMTP_PORT).',
    };
  }
  if (
    code.startsWith('ERR_TLS') ||
    code.startsWith('DEPTH_ZERO') ||
    code.startsWith('UNABLE_TO_VERIFY') ||
    msg.includes('wrong version number') ||
    msg.includes('tls') ||
    msg.includes('ssl') ||
    msg.includes('certificate')
  ) {
    return {
      code: 'tls_mismatch',
      message:
        'Incompatibilité TLS/SSL (utilisez SMTP_SECURE=true avec le port 465, ou SMTP_SECURE=false avec le port 587).',
    };
  }
  if (code === 'EENVELOPE' || respCode === 550 || respCode === 553 || respCode === 554) {
    return {
      code: 'sender_rejected',
      message:
        'Adresse expéditeur ou destinataire refusée par le serveur SMTP (vérifiez SMTP_FROM et SUPPORT_TO_EMAIL).',
    };
  }
  return {
    code: code || 'smtp_error',
    message: `Échec SMTP (${code || `code ${respCode || 'inconnu'}`}). Vérifiez SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER et SMTP_PASS.`,
  };
}

async function readJsonBody(req: ReqWithBody): Promise<Record<string, unknown> | undefined> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return undefined;
    }
  }
  const chunks: Buffer[] = [];
  let total = 0;
  const maxBytes = 4 * 1024 * 1024;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) return undefined;
    chunks.push(buf);
  }
  if (chunks.length === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

export default async function handler(req: ReqWithBody, res: ServerResponse) {
  try {
    if (req.method !== 'POST') {
      sendJson(res, 405, { ok: false, error: 'Method not allowed' });
      return;
    }

    const cfg = getSmtpConfig();
    if (!cfg.configured) {
      sendJson(res, 503, {
        ok: false,
        configured: false,
        missing: cfg.missing,
        error: 'Le serveur SMTP n’est pas encore configuré.',
      });
      return;
    }

    const forwarded = req.headers['x-forwarded-for'];
    const clientIp =
      (typeof forwarded === 'string' ? forwarded.split(',')[0].trim() : '') ||
      req.socket?.remoteAddress ||
      'unknown';

    if (isRateLimited(clientIp)) {
      sendJson(res, 429, {
        ok: false,
        error: 'Trop de requêtes. Veuillez patienter quelques minutes avant de réessayer.',
      });
      return;
    }

    const payload = await readJsonBody(req);
    const type =
      payload?.type === 'reply' ? 'reply' : payload?.type === 'new_ticket' ? 'new_ticket' : null;
    if (!type) {
      sendJson(res, 400, { ok: false, error: 'Type de message invalide.' });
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
      sendJson(res, 400, {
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
      auth: { user: cfg.user, pass: cfg.pass },
      connectionTimeout: 10000,
      socketTimeout: 15000,
    });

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

    sendJson(res, 200, { ok: true, configured: true });
  } catch (err) {
    const info = classifySmtpError(err);
    sendJson(res, 502, {
      ok: false,
      configured: true,
      errorCode: info.code,
      error: info.message,
    });
  }
}
