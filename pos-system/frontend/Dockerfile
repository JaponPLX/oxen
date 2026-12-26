# Frontend Dockerfile – build with Vite and serve with Nginx

# ---------- Build stage ----------
FROM node:20-alpine AS builder
WORKDIR /app

# Argumentos de construcción configurables
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL
ARG VITE_SYNC_SALES=false
ENV VITE_SYNC_SALES=$VITE_SYNC_SALES

# Instalar dependencias
COPY package.json package-lock.json* ./
RUN npm install

# Copiar código fuente y compilar bundle
COPY . .
RUN npm run build

# ---------- Production stage ----------
FROM nginx:alpine
# Copiar bundle compilado al directorio web de Nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Copiar configuración personalizada de Nginx con soporte SPA y proxy inverso
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]

