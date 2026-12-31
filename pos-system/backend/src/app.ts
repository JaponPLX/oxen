import express, { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import type { DataSource } from 'typeorm';
import { adminRoutes } from './admin';
import { authRoutes, requireFreshPassword, requireUser } from './auth';
import { branchRoutes } from './branch';
import { HttpError } from './validate';

export function createApp(db: DataSource) {
  const app = express();
  // Detrás de un proxy (Render, Nginx) hay que decir cuántos hay, para ver la dirección real y si llegó por HTTPS.
  app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'], connectSrc: ["'self'"], objectSrc: ["'none'"], frameAncestors: ["'none'"],
        upgradeInsecureRequests: null, // en red local puede usarse sin HTTPS
      },
    },
    crossOriginEmbedderPolicy: false,
  }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => { res.json({ status: 'ok', database: db.isInitialized }); });

  const api = express.Router();
  api.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!db.isInitialized) return next(new HttpError(503, 'La base de datos no está disponible'));
    // Otra página no puede poner este encabezado, así que no puede actuar en nombre de quien tiene la sesión abierta.
    if (req.method !== 'GET' && req.headers['x-mesavia'] !== '1') return next(new HttpError(403, 'Solicitud no permitida'));
    next();
  });
  api.use(authRoutes(db));
  api.use(requireUser(db), requireFreshPassword);
  api.use('/branches/:branchId', branchRoutes(db));
  api.use(adminRoutes(db));
  api.use((_req, _res, next) => next(new HttpError(404, 'No existe')));
  app.use('/api', api);

  const web = [path.resolve(__dirname, '../frontend-dist'), path.resolve(__dirname, '../../frontend/dist')].find((p) => fs.existsSync(p));
  if (web) {
    app.use(express.static(web, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(path.join(web, 'index.html'), { headers: { 'Cache-Control': 'no-cache' } }));
  }

  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    // express.json() marca con 400 o 413 un cuerpo que no es JSON válido o es demasiado grande.
    if (err?.status === 400 || err?.status === 413) return res.status(err.status).json({ error: 'La solicitud no es válida' });
    console.error(err);
    res.status(500).json({ error: 'Error interno' });
  });
  return app;
}
