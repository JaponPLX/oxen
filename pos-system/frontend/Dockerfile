# Frontend Dockerfile – build with Vite and serve with Nginx

# ---------- Build stage ----------
FROM node:20-alpine AS builder
WORKDIR /app

# Install dependencies (package-lock if present)
COPY package.json package-lock.json* ./
RUN npm install

# Copy source files and build
COPY . .
RUN npm run build

# ---------- Production stage ----------
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html

# Expose standard HTTP port
EXPOSE 80

# Use Nginx default command (runs nginx in foreground)
CMD ["nginx", "-g", "daemon off;" ]

