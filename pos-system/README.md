# 🍔 OXEN Burguer POS System (Backend & Frontend Architecture)

Punto de Venta (POS) y Facturación Electrónica DIAN modular y preparado para despliegue en contenedores Docker y servicios cloud.

## 🏛️ Arquitectura
- **Frontend** – React 18 + Vite (TypeScript) con Material‑UI, jsPDF y configuración dinámica de endpoints (`src/config/env.ts`). Servido con Nginx en contenedor Docker con reverse proxy a `/api/` y soporte SPA.
- **Backend** – Node.js + Express (TypeScript) + TypeORM + PostgreSQL, con soporte de CORS dinámico y `DATABASE_URL` para clouds como Railway / Render.
- **Base de Datos** – PostgreSQL 16 con verificación de salud (`healthcheck`) en Docker Compose.
- **Configuración Dinámica** – Variables de entorno centralizadas (`.env.example`) sin IPs ni rutas fijas hardcodeadas.

## 🚀 Inicio Rápido con Docker Compose
```bash
# Iniciar servicios con variables por defecto
docker compose up --build
```
- **Web UI:** `http://localhost:3000`
- **Backend API:** `http://localhost:8080/api`
- **PostgreSQL:** `localhost:5432`

## 💻 Desarrollo Local (Sin Docker)
```bash
# 1. Backend
cd backend
npm install
npm run dev   # corre en http://localhost:8080

# 2. Frontend (en otra terminal)
cd ../frontend
npm install
npm run dev   # corre en http://localhost:3000 (proxy automático de /api a 8080)
```
