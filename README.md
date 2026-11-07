# 🍔 OXEN Burguer & Salchipapas Artesanales — Sistema POS

Sistema integral de Punto de Venta (POS), Facturación Electrónica DIAN (UBL 2.1), Gestión de Comandas de Salón y Domicilios diseñado a medida para **OXEN Burguer & Salchipapas Artesanales** (Sede Barrio El Recuerdo, Popayán - Cauca).

---

## 🚀 Características Principales

### 🍽️ 1. Salón Principal & Control de Mesas
* **Control en Tiempo Real:** 8 mesas con monitoreo de tiempo transcurrido, total acumulado y estado (Libre / Ocupada / Esperando cuenta).
* **Operaciones Dinámicas de Salón:**
  * **+ Agregar Producto:** Abre selector de mesa y carga pedidos a la comanda activa.
  * **Cambiar Mesa:** Transfiere comandas entre mesas libres o fusiona con mesas ya ocupadas.
  * **Convertir en Domicilio:** Transforma la comanda de una mesa a pedido con entrega a domicilio sin perder el detalle del consumo.
  * **Unir Mesas:** Consolida los consumos de dos mesas en una sola.
* **Pre-Cuenta de Mesa:** Tirilla térmica de control interno no tributario lista para imprimir en 80mm o enviar por WhatsApp.

### 🛵 2. Módulo de Domicilios & Envíos
* **Flujo de Despacho:** Estados de preparación en cocina, asignación de repartidor en camino y entrega final con cobro.
* **Directorio de Clientes de Popayán:** Registro y autocompletado inteligente de clientes frecuentes (Nombre, Teléfono, Dirección, Barrio y Notas).
* **Tirilla de Domicilio:** Factura de entrega en formato térmico 80mm con datos del cliente y desglose de tarifas de envío.

### ⚡ 3. Facturación Electrónica DIAN (UBL 2.1)
* **Validación en Tiempo Real:** Generación de factura electrónica estándar DIAN con XML UBL 2.1.
* **Consecutivo Oficial:** Prefijo y numeración controlada (`SETP-XXXX`).
* **CUFE & Código QR:** Generación de Código Único de Facturación Electrónica con enlace directo de validación al catálogo VPFE de la DIAN (`catalogo-vpfe.dian.gov.co`).
* **Datos del Adquiriente:** Soporte de Cédula de Ciudadanía, NIT, Cédula de Extranjería y Pasaporte con correo de envío legal.

### 🖨️ 4. Impresión Térmica (80mm) y Exportación PDF
* **Aislamiento Total de Impresión:** Reglas `@media print` depuradas para imprimir tickets térmicos limpios sin elementos de la interfaz web de fondo.
* **Descarga de PDF Directa:** Integración nativa de `jsPDF` en todos los comprobantes (Facturas POS, Facturas DIAN, Domicilios y Pre-cuentas).

### 🔒 5. Arqueo y Cierre Final de Caja
* **Protección de Saldo Pendiente:** Bloqueo automático que impide cerrar caja si existen mesas activas o domicilios sin cobrar.
* **Reporte Fiscal de Cierre:** Balance detallado por medios de pago (Efectivo, Datáfono, Bancolombia QR, Nequi, Daviplata), arqueo físico, diferencia de caja y firmas de responsabilidad.

### 👤 6. Seguridad & Roles
* Cuentas de usuario configuradas con permisos confidenciales (Administrador y Meseros).
* Interfaz limpia sin conmutadores de perfil visibles para evitar accesos no autorizados.

---

## 🛠️ Stack Tecnológico

* **Frontend:** React 18, TypeScript, Vite, Material-UI (MUI v5), jsPDF.
* **Backend:** Node.js, Express, TypeScript, TypeORM.
* **Base de Datos & Contenedores:** PostgreSQL, Docker, Docker Compose.

---

## 💻 Inicio Rápido (Local)

### Requisitos
* Node.js v18+ y npm
* Docker & Docker Compose (recomendado para producción o entorno completo)

### 🐳 Opción 1: Despliegue con Docker Compose (Recomendado)
Puedes iniciar la base de datos PostgreSQL, la API y la interfaz web con un solo comando desde la raíz del proyecto:
```bash
# 1. Clonar el repositorio y copiar variables de entorno
cp .env.example .env

# 2. Levantar los 3 contenedores (DB + Backend + Frontend Nginx SPA)
docker compose up --build
```
* **Frontend Web (Nginx SPA + Reverse Proxy):** `http://localhost:3000`
* **API Backend REST:** `http://localhost:8080/api`
* **Base de Datos PostgreSQL:** `localhost:5432`

### 💻 Opción 2: Ejecución Local en Desarrollo (Sin Docker)
```bash
# Frontend
cd pos-system/frontend
npm install
npm run dev # Ejecuta en http://localhost:3000

# Backend (en otra terminal)
cd pos-system/backend
npm install
npm run dev # Ejecuta en http://localhost:8080
```

---

## ⚙️ Variables de Entorno y Rutas Dinámicas
El sistema está diseñado sin rutas absolutas ni fijas (hardcodeadas), adaptándose dinámicamente a cualquier IP, puerto o máquina:
* **`VITE_API_URL`**: URL de la API (por defecto `/api` relativo para Nginx en Docker, o mediante proxy de Vite en desarrollo local).
* **`POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB`**: Credenciales de base de datos dinámicas.
* **`DATABASE_URL`**: Conexión directa a servicios en la nube (Railway, Render, Supabase).
* **`PORT` / `WEB_PORT` / `DB_PORT`**: Puertos dinámicos configurables en el archivo `.env`.
* **SPA Fallback:** Configuración de `nginx.conf` para enrutamiento limpio y sin errores 404 al recargar cualquier sección.

---

## 📍 Datos de la Sede
* **Establecimiento:** OXEN BURGUER & SALCHIPAPAS ARTESANALES
* **NIT:** 901.458.789-2 (Régimen Simple de Tributación)
* **Ubicación:** Barrio El Recuerdo, Popayán - Cauca, Colombia
* **WhatsApp / Pedidos:** 310 123 4567

---
© 2026 OXEN Burguer. Desarrollado por **JaponPLX**.
