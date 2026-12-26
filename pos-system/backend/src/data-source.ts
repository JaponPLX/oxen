import 'reflect-metadata';
import dotenv from 'dotenv';
import { DataSource } from 'typeorm';
import { Dish } from './entity/Dish';
import { Sale } from './entity/Sale';
import { CreateDishAndSale1766700000000 } from './migration/1766700000000-CreateDishAndSale';

dotenv.config();

const connection = process.env.DATABASE_URL
  ? { url: process.env.DATABASE_URL }
  : {
      host: process.env.DB_HOST || 'db',
      port: Number(process.env.DB_PORT) || 5432,
      username: process.env.DB_USER || 'pos',
      password: process.env.DB_PASSWORD || 'pospwd',
      database: process.env.DB_NAME || 'posdb',
    };

export const AppDataSource = new DataSource({
  type: 'postgres',
  ...connection,
  entities: [Dish, Sale],
  migrations: [CreateDishAndSale1766700000000],
  migrationsRun: true,
});
