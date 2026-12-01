import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  claimAdminPasscode,
  createBlock,
  createBooking,
  deleteBlock,
  getAdminAuthStatus,
  getAdminDashboardState,
  getPublicState,
  lookupBooking,
  updateBookingStatus,
  updateExchangeRate,
  upsertProperty,
  verifyAdminPasscode,
} from './server/store.ts';
import type { BookingStatus } from './src/shared/types.ts';

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function signAdminToken(): string {
  const exp = Date.now() + 12 * 60 * 60 * 1000;
  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp })).toString(
    'base64url',
  );
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf-8'),
    ) as { role: string; exp: number };
    return decoded.role === 'admin' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ error: 'Sesión administrativa requerida o expirada.' });
    return;
  }
  next();
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const server = http.createServer(app);

  // WebSocket server for real-time catalog, availability, and management sync
  const wss = new WebSocketServer({ server, path: '/ws' });
  const adminSockets = new Set<WebSocket>();

  function broadcastSync(): void {
    const publicMsg = JSON.stringify({
      type: 'sync:public',
      payload: getPublicState(),
    });
    const adminMsg = JSON.stringify({
      type: 'sync:admin',
      payload: getAdminDashboardState(),
    });

    for (const client of wss.clients) {
      if (client.readyState !== WebSocket.OPEN) continue;
      if (adminSockets.has(client)) {
        client.send(adminMsg);
      } else {
        client.send(publicMsg);
      }
    }
  }

  wss.on('connection', (ws, req) => {
    const reqUrl = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const token = reqUrl.searchParams.get('token') || '';
    if (token && verifyAdminToken(token)) {
      adminSockets.add(ws);
      ws.send(JSON.stringify({ type: 'sync:admin', payload: getAdminDashboardState() }));
    } else {
      ws.send(JSON.stringify({ type: 'sync:public', payload: getPublicState() }));
    }

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as { type?: string; token?: string };
        if (msg.type === 'auth:admin' && msg.token && verifyAdminToken(msg.token)) {
          adminSockets.add(ws);
          ws.send(JSON.stringify({ type: 'sync:admin', payload: getAdminDashboardState() }));
        } else if (msg.type === 'sync:request') {
          if (adminSockets.has(ws)) {
            ws.send(JSON.stringify({ type: 'sync:admin', payload: getAdminDashboardState() }));
          } else {
            ws.send(JSON.stringify({ type: 'sync:public', payload: getPublicState() }));
          }
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    ws.on('close', () => {
      adminSockets.delete(ws);
    });
  });

  // Public API routes
  app.get('/api/state', (_req, res) => {
    res.json(getPublicState());
  });

  app.post('/api/bookings', (req, res) => {
    const result = createBooking(req.body || {});
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    broadcastSync();
    res.status(201).json({ booking: result.booking });
  });

  app.post('/api/bookings/lookup', (req, res) => {
    const { code, contact } = (req.body || {}) as { code?: string; contact?: string };
    const found = lookupBooking(code || '', contact || '');
    if (!found) {
      res.status(404).json({
        error: 'No encontramos una reserva con ese código y email o teléfono.',
      });
      return;
    }
    res.json({ booking: found });
  });

  // Admin auth routes
  app.get('/api/admin/status', (_req, res) => {
    res.json(getAdminAuthStatus());
  });

  app.post('/api/admin/claim', (req, res) => {
    const { passcode } = (req.body || {}) as { passcode?: string };
    const claimed = claimAdminPasscode(passcode || '');
    if (!claimed.ok) {
      res.status(400).json({ error: claimed.error });
      return;
    }
    const token = signAdminToken();
    res.status(201).json({ token });
  });

  app.post('/api/admin/login', (req, res) => {
    const { passcode } = (req.body || {}) as { passcode?: string };
    if (!verifyAdminPasscode(passcode || '')) {
      res.status(401).json({ error: 'Clave administrativa incorrecta.' });
      return;
    }
    const token = signAdminToken();
    res.json({ token });
  });

  // Protected Admin Management Routes
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    res.json(getAdminDashboardState());
  });

  app.post('/api/admin/properties', requireAdmin, (req, res) => {
    const result = upsertProperty(req.body || {});
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    broadcastSync();
    res.json({ property: result.property });
  });

  app.patch('/api/admin/bookings/:id', requireAdmin, (req, res) => {
    const { status } = (req.body || {}) as { status?: BookingStatus };
    if (status !== 'deposit_paid' && status !== 'checked_in' && status !== 'cancelled') {
      res.status(400).json({ error: 'Estado de reserva inválido.' });
      return;
    }
    const result = updateBookingStatus(String(req.params.id), status);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    broadcastSync();
    res.json({ booking: result.booking });
  });

  app.post('/api/admin/blocks', requireAdmin, (req, res) => {
    const result = createBlock(req.body || {});
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    broadcastSync();
    res.status(201).json({ block: result.block });
  });

  app.delete('/api/admin/blocks/:id', requireAdmin, (req, res) => {
    const removed = deleteBlock(String(req.params.id));
    if (!removed) {
      res.status(404).json({ error: 'Bloqueo no encontrado.' });
      return;
    }
    broadcastSync();
    res.json({ ok: true });
  });

  app.put('/api/admin/exchange-rate', requireAdmin, (req, res) => {
    const { exchangeRate } = (req.body || {}) as { exchangeRate?: number };
    const result = updateExchangeRate(Number(exchangeRate));
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    broadcastSync();
    res.json({ exchangeRate: result.exchangeRate });
  });

  // Mount Vite middleware in development or serve built dist/ in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (isProd && fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`San Clemente Alquileres listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
