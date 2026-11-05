import type { IncomingMessage, ServerResponse } from 'node:http';
import { log } from './log.ts';

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): void {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(JSON.stringify(body));
}

function sendError(
  res: ServerResponse,
  status: number,
  error: string,
  message: string,
  headers: Record<string, string> = {},
): void {
  sendJson(res, status, { error, message }, headers);
}

function route(req: IncomingMessage, res: ServerResponse, pathname: string): void {
  if (pathname === '/health') {
    if (req.method === 'GET') {
      sendJson(res, 200, { status: 'ok' });
      return;
    }
    sendError(res, 405, 'method_not_allowed', 'Method not allowed', { allow: 'GET' });
    return;
  }
  sendError(res, 404, 'not_found', 'Route not found');
}

function parsePathname(url: string | undefined): string | undefined {
  try {
    return new URL(url ?? '/', 'http://localhost').pathname;
  } catch {
    return undefined;
  }
}

export function app(req: IncomingMessage, res: ServerResponse): void {
  const startedAt = performance.now();
  const pathname = parsePathname(req.url);
  res.on('finish', () => {
    log('info', 'request', {
      method: req.method,
      path: pathname,
      status: res.statusCode,
      durationMs: Math.round(performance.now() - startedAt),
    });
  });

  if (pathname === undefined) {
    sendError(res, 400, 'invalid_request', 'Malformed request URL');
    return;
  }

  try {
    route(req, res, pathname);
  } catch (error) {
    log('error', 'unhandled error', { error: String(error) });
    if (res.headersSent) {
      res.destroy();
      return;
    }
    sendError(res, 500, 'internal_error', 'Internal server error');
  }
}
