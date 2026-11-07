# ========================================================
# OXEN BURGUER POS - Multi-stage Production Dockerfile
# Diseñado para Render, Railway, Fly.io o Docker local
# ========================================================

# ---------- Stage 1: Build Frontend (Vite + React) ----------
FROM node:20-alpine AS frontend-builder
WORKDIR /app/frontend

COPY pos-system/frontend/package.json pos-system/frontend/package-lock.json* ./
RUN npm install

COPY pos-system/frontend/ ./
RUN npm run build

# ---------- Stage 2: Build Backend (TypeScript + Express) ----------
FROM node:20-alpine AS backend-builder
WORKDIR /app/backend

COPY pos-system/backend/package.json pos-system/backend/package-lock.json* pos-system/backend/tsconfig.json ./
RUN npm install

COPY pos-system/backend/ ./
RUN npm run build

# ---------- Stage 3: Production Runner (Fullstack) ----------
FROM node:20-alpine
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0

# Copiar solo package y dependencias de producción del backend
COPY pos-system/backend/package.json pos-system/backend/package-lock.json* ./
RUN npm install --omit=dev

# Copiar código transpilado del backend
COPY --from=backend-builder /app/backend/dist ./dist

# Copiar el frontend compilado para que Express lo sirva directamente
COPY --from=frontend-builder /app/frontend/dist ./frontend-dist

# Render asigna dinámicamente la variable $PORT
EXPOSE 8080 10000 3000

CMD ["node", "dist/index.js"]
