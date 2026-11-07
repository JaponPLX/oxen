// src/seed.ts
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { Dish } from './entity/Dish';
import dotenv from 'dotenv';

dotenv.config();

const AppDataSource = new DataSource(
  process.env.DATABASE_URL
    ? {
        type: 'postgres',
        url: process.env.DATABASE_URL,
        entities: [Dish],
        synchronize: true,
      }
    : {
        type: 'postgres',
        host: process.env.DB_HOST || 'db',
        port: Number(process.env.DB_PORT) || 5432,
        username: process.env.DB_USER || 'pos',
        password: process.env.DB_PASSWORD || 'pospwd',
        database: process.env.DB_NAME || 'posdb',
        entities: [Dish],
        synchronize: true,
      }
);

const dishes: Partial<Dish>[] = [
  // Burgers
  { name: 'Dali', price: 31.0, category: 'Burgers' },
  { name: 'Botero', price: 31.0, category: 'Burgers' },
  { name: 'Frida', price: 30.0, category: 'Burgers' },
  { name: 'Ozzy', price: 30.0, category: 'Burgers' },
  { name: 'Sabina', price: 32.0, category: 'Burgers' },
  { name: 'Mercury', price: 32.0, category: 'Burgers' },
  { name: 'Recco', price: 33.0, category: 'Burgers' },
  { name: 'Ox Tradicional', price: 28.5, category: 'Burgers' },
  { name: 'Picasso', price: 31.0, category: 'Burgers' },
  { name: 'Bowie', price: 30.0, category: 'Burgers' },
  { name: 'Cama de Queso', price: 11.0, category: 'Add-ons' },
  // Hot Dogs
  { name: 'Sinatra Hot Dog', price: 29.5, category: 'Hot Dogs' },
  // Salchipapas (main)
  { name: 'Ox Fusión', price: 33.5, category: 'Salchipapas' },
  { name: 'Ox Parrillera', price: 35.0, category: 'Salchipapas' },
  // Bebidas
  { name: 'Gaseosa 1.5L', price: 11.0, category: 'Bebidas' },
  { name: 'Coca‑Cola 1.5L', price: 11.0, category: 'Bebidas' },
  { name: 'Club Colombia', price: 8.0, category: 'Bebidas' },
  { name: 'Corona', price: 10.0, category: 'Bebidas' }
];

AppDataSource.initialize()
  .then(async () => {
    const repo = AppDataSource.getRepository(Dish);
    for (const d of dishes) {
      const dish = repo.create(d as any);
      await repo.save(dish);
    }
    console.log('✅ Sample dishes inserted');
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Seed error', err);
    process.exit(1);
  });

