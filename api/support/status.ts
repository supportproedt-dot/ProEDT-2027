import type { IncomingMessage, ServerResponse } from 'http';
import { getSmtpConfig, verifySmtpConnection } from '../_smtp';

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const url = new URL(req.url || '/', 'http://localhost');
  if (url.searchParams.get('verify') === '1') {
    const result = await verifySmtpConnection();
    sendJson(res, 200, result);
    return;
  }

  const cfg = getSmtpConfig();
  sendJson(res, 200, { configured: cfg.configured, missing: cfg.missing });
}
