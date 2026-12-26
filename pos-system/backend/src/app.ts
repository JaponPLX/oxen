import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { DataSource } from 'typeorm';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import path from 'path';
import fs from 'fs';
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

  // Todo lo que sigue hasta auth necesita la base de datos
  app.use(['/api/dishes', '/api/sales'], (_req: Request, res: Response, next: NextFunction) => {
    if (db.isInitialized) return next();
    res.status(503).json({ error: 'La base de datos no está disponible' });
  });

  // Ventas. PUT porque la caja crea el identificador y puede repetir el envío sin duplicar.
  app.get('/api/sales', safe(async (_req, res) => {
    res.json(await listSales(db));
  }));

  app.put('/api/sales/:uid', safe(async (req, res) => {
    res.json(await saveSale(db, parseSale(req.params.uid, req.body)));
  }));

  // CRUD for dishes (menu items)
  app.get('/api/dishes', safe(async (_req, res) => {
    const dishes = await db.getRepository(Dish).find();
    res.json(dishes);
  }));

  app.post('/api/dishes', safe(async (req, res) => {
    const repo = db.getRepository(Dish);
    const dish = repo.create(req.body);
    const saved = await repo.save(dish);
    res.status(201).json(saved);
  }));

  app.put('/api/dishes/:id', safe(async (req, res) => {
    const repo = db.getRepository(Dish);
    const dish = await repo.findOneBy({ id: Number(req.params.id) });
    if (!dish) return res.status(404).json({ error: 'Not found' });
    repo.merge(dish, req.body);
    const saved = await repo.save(dish);
    res.json(saved);
  }));

  app.delete('/api/dishes/:id', safe(async (req, res) => {
    const repo = db.getRepository(Dish);
    const result = await repo.delete({ id: Number(req.params.id) });
    res.json(result);
  }));

  // Placeholder auth routes (register / login)
  app.post('/api/auth/register', safe(async (req, res) => {
    const { username, password } = req.body;
    const hash = await bcrypt.hash(password, 10);
    // In a real app you'd store the user; here we just return a token.
    const token = jwt.sign({ username }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
    res.json({ token });
  }));

  app.post('/api/auth/login', safe(async (req, res) => {
    const { username, password } = req.body;
    // For demo, accept any credentials.
    const token = jwt.sign({ username }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
    res.json({ token });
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
    if (err instanceof InvalidSaleError || (err as { status?: number }).status === 400) {
      return res.status(400).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Error interno' });
  });

  return app;
}
