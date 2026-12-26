import { createApp } from './app';
import { AppDataSource } from './data-source';

if (process.env.DATABASE_URL || process.env.DB_HOST) {
  AppDataSource.initialize()
    .then(() => console.log('🔌 Database connected successfully'))
    .catch((err) => console.warn('⚠️ Database connection warning (running in standalone mode):', err.message));
} else {
  console.log('ℹ️ No database configured. Running backend in standalone mode.');
}

const PORT = Number(process.env.PORT) || 8080;
const HOST = process.env.HOST || '0.0.0.0';
createApp(AppDataSource).listen(PORT, HOST, () => {
  console.log(`🚀 Server listening on http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
});

