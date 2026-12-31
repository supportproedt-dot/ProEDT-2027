import type { IncomingMessage, ServerResponse } from 'http';
import nodemailer from 'nodemailer';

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
  return {
    code: code || 'smtp_error',
    message: `Échec SMTP (${code || `code ${respCode || 'inconnu'}`}). Vérifiez SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER et SMTP_PASS.`,
  };
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    if (req.method !== 'GET') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const cfg = getSmtpConfig();
    const url = new URL(req.url || '/', 'http://localhost');

    if (url.searchParams.get('verify') === '1') {
      if (!cfg.configured) {
        sendJson(res, 200, { configured: false, missing: cfg.missing, verified: false });
        return;
      }
      try {
        const transporter = nodemailer.createTransport({
          host: cfg.host,
          port: cfg.port,
          secure: cfg.secure,
          auth: { user: cfg.user, pass: cfg.pass },
          connectionTimeout: 10000,
          socketTimeout: 15000,
        });
        await transporter.verify();
        sendJson(res, 200, { configured: true, verified: true });
      } catch (err) {
        const info = classifySmtpError(err);
        sendJson(res, 200, {
          configured: true,
          verified: false,
          errorCode: info.code,
          error: info.message,
        });
      }
      return;
    }

    sendJson(res, 200, { configured: cfg.configured, missing: cfg.missing });
  } catch (err) {
    const info = classifySmtpError(err);
    sendJson(res, 500, { configured: false, verified: false, errorCode: info.code, error: info.message });
  }
}
