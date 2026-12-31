# Mesavia: pantallas y servidor en una sola imagen.
FROM node:22-alpine AS web
WORKDIR /app
COPY pos-system/frontend/package.json pos-system/frontend/package-lock.json ./
RUN npm ci
COPY pos-system/frontend/ ./
RUN npm run build

FROM node:22-alpine AS api
WORKDIR /app
COPY pos-system/backend/package.json pos-system/backend/package-lock.json ./
RUN npm ci
COPY pos-system/backend/tsconfig.json ./
COPY pos-system/backend/src ./src
RUN npm run build && npm prune --omit=dev

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=api /app/node_modules ./node_modules
COPY --from=api /app/dist ./dist
COPY pos-system/backend/package.json ./
COPY --from=web /app/dist ./frontend-dist
# Sin permisos de administrador dentro del contenedor.
USER node
EXPOSE 8080
CMD ["node", "dist/index.js"]
