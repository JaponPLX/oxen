import 'reflect-metadata';
import express, { Request, Response } from 'express';
import cors from 'cors';
import { DataSource } from 'typeorm';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import path from 'path';
import fs from 'fs';
import { Dish } from './entity/Dish';

dotenv.config();

const app = express();
const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(cors({ origin: corsOrigin === '*' ? true : corsOrigin }));
app.use(express.json());

const AppDataSource = new DataSource(
  process.env.DATABASE_URL
    ? {
        type: 'postgres',
        url: process.env.DATABASE_URL,
        entities: [Dish],
        synchronize: process.env.NODE_ENV !== 'production',
      }
    : {
        type: 'postgres',
        host: process.env.DB_HOST || 'db',
        port: Number(process.env.DB_PORT) || 5432,
        username: process.env.DB_USER || 'pos',
        password: process.env.DB_PASSWORD || 'pospwd',
        database: process.env.DB_NAME || 'posdb',
        entities: [Dish],
        synchronize: process.env.NODE_ENV !== 'production',
      }
);

if (process.env.DATABASE_URL || process.env.DB_HOST) {
  AppDataSource.initialize()
    .then(() => console.log('🔌 Database connected successfully'))
    .catch((err) => console.warn('⚠️ Database connection warning (running in standalone mode):', err.message));
} else {
  console.log('ℹ️ No database configured. Running backend in standalone mode.');
}

// Simple health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

// CRUD for dishes (menu items)
app.get('/api/dishes', async (_req, res) => {
  const dishes = await AppDataSource.getRepository(Dish).find();
  res.json(dishes);
});

app.post('/api/dishes', async (req, res) => {
  const repo = AppDataSource.getRepository(Dish);
  const dish = repo.create(req.body);
  const saved = await repo.save(dish);
  res.status(201).json(saved);
});

app.put('/api/dishes/:id', async (req, res) => {
  const repo = AppDataSource.getRepository(Dish);
  const dish = await repo.findOneBy({ id: Number(req.params.id) });
  if (!dish) return res.status(404).json({ error: 'Not found' });
  repo.merge(dish, req.body);
  const saved = await repo.save(dish);
  res.json(saved);
});

app.delete('/api/dishes/:id', async (req, res) => {
  const repo = AppDataSource.getRepository(Dish);
  const result = await repo.delete({ id: Number(req.params.id) });
  res.json(result);
});

// Placeholder auth routes (register / login)
app.post('/api/auth/register', async (req, res) => {
  const { username, password } = req.body;
  const hash = await bcrypt.hash(password, 10);
  // In a real app you'd store the user; here we just return a token.
  const token = jwt.sign({ username }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
  res.json({ token });
});

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  // For demo, accept any credentials.
  const token = jwt.sign({ username }, process.env.JWT_SECRET || 'secret', { expiresIn: '7d' });
  res.json({ token });
});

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

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(`🚀 Server listening on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
});

