import 'reflect-metadata';
import express, { Request, Response } from 'express';
import cors from 'cors';
import { DataSource } from 'typeorm';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcrypt';
import { Dish } from './entity/Dish';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'db',
  port: Number(process.env.DB_PORT) || 5432,
  username: process.env.DB_USER || 'pos',
  password: process.env.DB_PASSWORD || 'pospwd',
  database: process.env.DB_NAME || 'posdb',
  entities: [Dish],
  synchronize: true, // for dev only
});

AppDataSource.initialize()
  .then(() => console.log('🔌 Database connected'))
  .catch((err) => console.error('❌ DB init error', err));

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

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`🚀 Server listening on http://localhost:${PORT}`);
});

