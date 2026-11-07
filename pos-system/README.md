# Restaurante POS System

A modern point‑of‑sale (POS) application for a restaurant.

## Architecture
- **Frontend** – React + Vite (TypeScript) with Material‑UI.
- **Backend** – Node.js + Express (TypeScript) + TypeORM + PostgreSQL.
- **Database** – PostgreSQL (docker‑compose).
- **Payments** – Stripe (plug‑and‑play, replace with any gateway).
- **Deployment** – Docker Compose for local dev, can be migrated to Railway, Vercel, etc.

## Quick start (local)
```bash
# clone / create repo
mkdir -p pos-system && cd pos-system

# backend
cd backend
npm install
npm run dev   # runs on http://localhost:8080

# frontend (in another terminal)
cd ../frontend
npm install
npm run dev   # runs on http://localhost:3000
```

## Docker compose
```bash
docker compose up --build
```

The API will be reachable at `http://localhost:8080/api` and the UI at `http://localhost:3000`.

---
Feel free to add more features (tables, orders, inventory, reports) as the project evolves.
