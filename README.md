# OXEN POS

A point-of-sale web app for a small restaurant in Popayán, Colombia. Waiters take orders by table, staff track deliveries, and the manager closes the cash register at the end of the shift.

I manage a restaurant, and I built this around problems I see at work: orders that move between tables, deliveries that get lost, and cash that does not match at closing time.

**Stack:** React 18, TypeScript, Vite, Material UI, jsPDF, Node.js, Express, TypeORM, PostgreSQL, Docker

> The interface is in Spanish. [Resumen en español](#resumen-en-español)

## What it does

- **Tables:** 8 tables with their open order, elapsed time and running total. Move an order to another table, merge two tables, or turn a table order into a delivery.
- **Deliveries:** in preparation, on the way, delivered. Returning customers are saved and autocompleted.
- **Payments:** cash with change calculation, card, Bancolombia QR, Nequi and Daviplata. Refunds are recorded with a reason.
- **Receipts:** 80 mm thermal format, PDF download, and a prepared message to share on WhatsApp.
- **Cash closing:** totals by payment method, including delivered orders, expenses, counted cash and the difference. It will not close while tables or deliveries are still unpaid.
- **Roles:** administrator and waiter, with different permissions.

## Current status

This is a working prototype, not production software.

| Area | Today |
|---|---|
| Sales and refunds | Saved in the browser first, then copied to PostgreSQL through the API. With no connection they wait in a queue and are sent later |
| Screens | They still read from the browser (`localStorage`), so each device shows only its own data |
| Open tables, deliveries, customers and closings | Browser only |
| API security | Every request needs a session, except login and health. Waiters can send sales; only administrators can read them, record refunds or create users |
| Login | With the API: users in PostgreSQL, passwords hashed with bcrypt, 12-hour sessions, and a 15-minute lock after 5 failed attempts. Without the API: demo accounts checked in the browser, for trying the app only |
| HTTPS | Not included. Put the app behind HTTPS before using it outside a local network |
| Electronic invoice (DIAN) | Simulation only. It has no tax validity and nothing is sent to DIAN |
| Automated tests | Totals, refunds, cash closing, deliveries, offline queue, and the login, permissions and sales API against a real PostgreSQL. They run on every push |

## Next steps

1. Read sales from the API, so all devices share the same data.
2. Move open tables, deliveries, customers and closings to PostgreSQL.
3. Add a screen to manage users.

## Run it

With Docker:

```bash
cp .env.example .env   # set JWT_SECRET and ADMIN_PASSWORD (required) and change POSTGRES_PASSWORD
docker compose up --build
```

- Web app: http://localhost:3000
- API: http://localhost:8080/api/health

The first start creates the administrator from `ADMIN_USERNAME` and `ADMIN_PASSWORD`. To add a waiter:

```bash
TOKEN=$(curl -s localhost:8080/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"admin","password":"YOUR_PASSWORD"}' | jq -r .token)

curl localhost:8080/api/users -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"username":"ana","name":"Ana","role":"mesero","password":"AT_LEAST_10_CHARACTERS"}'
```

Without Docker (Node.js 18 or later), the web app works on its own:

```bash
cd pos-system/frontend
npm install
npm run dev
```

This way sales stay in the browser. To copy them to PostgreSQL, run the backend too and set `VITE_SYNC_SALES=true`.

In this mode you log in with the demo accounts in `pos-system/frontend/src/data/store.ts`. They do not work against the API.

## Tests

```bash
cd pos-system/frontend && npm test     # Node.js 22.18 or later, no extra packages

cd pos-system/backend                  # needs an empty PostgreSQL database with "test" in its name
DATABASE_URL=postgresql://pos:pospwd@localhost:5432/posdb_test npm test
```

## How a sale is saved

1. The till creates the sale with a unique `uid` and saves it in the browser.
2. It sends `PUT /api/sales/:uid` with the user's session. If that fails, it tries again every 15 seconds and when the connection comes back. If the session expired, sales wait until someone logs in again.
3. The API checks the data and saves it. Sending the same sale twice does not duplicate it, and a late retry cannot undo a refund.

Customer data typed for the demo invoice is not sent to the API.

## Project structure

```
pos-system/
├── frontend/src/
│   ├── components/   # tables, deliveries, payment, receipts, cash closing
│   └── data/         # menu, business rules (store.ts), login (auth.ts) and sending sales (salesSync.ts)
├── frontend/test/
├── backend/src/      # Express API, login, TypeORM entities and migrations
└── backend/test/
```

## Resumen en español

Sistema de punto de venta para un restaurante pequeño: mesas, domicilios, cobros, recibos de 80 mm y cierre de caja. Es un prototipo funcional. Las ventas se guardan en el navegador y se copian a PostgreSQL; las mesas, los domicilios y los clientes siguen solo en el navegador. Con la API, los usuarios inician sesión con contraseñas cifradas y permisos por rol; sin ella, las cuentas son de demostración. La factura electrónica es una simulación sin validez fiscal: no envía nada a la DIAN.

## Author

Jhon Alejandro Beleño Garzón · [github.com/JaponPLX](https://github.com/JaponPLX)
