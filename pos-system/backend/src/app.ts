import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { DataSource } from 'typeorm';
import path from 'path';
import fs from 'fs';
import { createUser, currentUser, InvalidUserError, login, requireAdmin, requireLogin } from './auth';
import { Dish } from './entity/Dish';
import { InvalidSaleError, parseSale } from './parse-sale';
import { listSales, saveSale } from './sales';

type Handler = (req: Request, res: Response) => Promise<unknown>;

// Express 4 no captura los errores de las funciones async: sin esto, un fallo de la base de datos apaga el servidor.
const safe = (handler: Handler) => (req: Request, res: Response, next: NextFunction) => {
  handler(req, res).catch(next);
};

export function createApp(db: DataSource) {
  const app = express();
  const corsOrigin = process.env.CORS_ORIGIN || '*';
  app.use(cors({ origin: corsOrigin === '*' ? true : corsOrigin }));
  app.use(express.json());

  // Simple health check
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', database: db.isInitialized });
  });

  // Todo lo que sigue necesita la base de datos
  app.use(['/api/auth', '/api/users', '/api/dishes', '/api/sales'], (_req: Request, res: Response, next: NextFunction) => {
    if (db.isInitialized) return next();
    res.status(503).json({ error: 'La base de datos no está disponible' });
  });

  app.post('/api/auth/login', safe(login(db)));

  // De aquí en adelante hay que iniciar sesión
  app.use(['/api/users', '/api/dishes', '/api/sales'], requireLogin);

  app.post('/api/users', requireAdmin, safe(async (req, res) => {
    res.status(201).json(await createUser(db, req.body));
  }));

  // Ventas. PUT porque la caja crea el identificador y puede repetir el envío sin duplicar.
  app.get('/api/sales', requireAdmin, safe(async (_req, res) => {
    res.json(await listSales(db));
  }));

  app.put('/api/sales/:uid', safe(async (req, res) => {
    const sale = parseSale(req.params.uid, req.body);
    if (sale.status === 'refunded' && currentUser(res).role !== 'admin') {
      return res.status(403).json({ error: 'Solo el administrador puede registrar devoluciones' });
    }
    res.json(await saveSale(db, sale));
  }));

  // CRUD for dishes (menu items)
  app.get('/api/dishes', safe(async (_req, res) => {
    const dishes = await db.getRepository(Dish).find();
    res.json(dishes);
  }));

  app.post('/api/dishes', requireAdmin, safe(async (req, res) => {
    const repo = db.getRepository(Dish);
    const dish = repo.create(req.body);
    const saved = await repo.save(dish);
    res.status(201).json(saved);
  }));

  app.put('/api/dishes/:id', requireAdmin, safe(async (req, res) => {
    const repo = db.getRepository(Dish);
    const dish = await repo.findOneBy({ id: Number(req.params.id) });
    if (!dish) return res.status(404).json({ error: 'Not found' });
    repo.merge(dish, req.body);
    const saved = await repo.save(dish);
    res.json(saved);
  }));

  app.delete('/api/dishes/:id', requireAdmin, safe(async (req, res) => {
    const repo = db.getRepository(Dish);
    const result = await repo.delete({ id: Number(req.params.id) });
    res.json(result);
  }));

  // Servir frontend compilado (Single Page Application)
  const candidateStaticPaths = [
    path.resolve(__dirname, '../frontend-dist'),
    path.resolve(__dirname, '../../frontend/dist'),
    path.resolve(process.cwd(), 'frontend-dist'),
    path.resolve(process.cwd(), 'pos-system/frontend/dist'),
  ];

  let publicStaticPath: string | null = null;
  for (const p of candidateStaticPaths) {
    if (fs.existsSync(p)) {
      publicStaticPath = p;
      break;
    }
  }

  if (publicStaticPath) {
    console.log(`📂 Servidor web activo para frontend desde: ${publicStaticPath}`);
    app.use(express.static(publicStaticPath));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.join(publicStaticPath!, 'index.html'));
    });
  }

  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    // express.json() marca con status 400 un cuerpo que no es JSON válido.
    if (err instanceof InvalidSaleError || err instanceof InvalidUserError || (err as { status?: number }).status === 400) {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Error interno' });
  });

  return app;
}
