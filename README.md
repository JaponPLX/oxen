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
| API security | The API does not check who is calling. Run it on a local network, not on the internet |
| Login | Demo accounts checked in the browser. Not secure for real use |
| Electronic invoice (DIAN) | Simulation only. It has no tax validity and nothing is sent to DIAN |
| Automated tests | Totals, refunds, cash closing, deliveries, offline queue, and the sales API against a real PostgreSQL. They run on every push |

## Next steps

1. Replace the demo login with real authentication and hashed passwords, and protect the API with it.
2. Read sales from the API, so all devices share the same data.
3. Move open tables, deliveries, customers and closings to PostgreSQL.

## Run it

With Docker:

```bash
cp .env.example .env   # change the passwords and JWT_SECRET
docker compose up --build
```

- Web app: http://localhost:3000
- API: http://localhost:8080/api/health

Without Docker (Node.js 18 or later), the web app works on its own:

```bash
cd pos-system/frontend
npm install
npm run dev
```

This way sales stay in the browser. To copy them to PostgreSQL, run the backend too and set `VITE_SYNC_SALES=true`.

The demo accounts are in `pos-system/frontend/src/data/store.ts`.

## Tests

```bash
cd pos-system/frontend && npm test     # Node.js 22.18 or later, no extra packages

cd pos-system/backend                  # needs an empty PostgreSQL database with "test" in its name
DATABASE_URL=postgresql://pos:pospwd@localhost:5432/posdb_test npm test
```

## How a sale is saved

1. The till creates the sale with a unique `uid` and saves it in the browser.
2. It sends `PUT /api/sales/:uid`. If that fails, it tries again every 15 seconds and when the connection comes back.
3. The API checks the data and saves it. Sending the same sale twice does not duplicate it, and a late retry cannot undo a refund.

Customer data typed for the demo invoice is not sent to the API.

## Project structure

```
pos-system/
├── frontend/src/
│   ├── components/   # tables, deliveries, payment, receipts, cash closing
│   └── data/         # menu, business rules (store.ts) and sending sales (salesSync.ts)
├── frontend/test/
├── backend/src/      # Express API, TypeORM entities and migration
└── backend/test/
```

## Resumen en español

Sistema de punto de venta para un restaurante pequeño: mesas, domicilios, cobros, recibos de 80 mm y cierre de caja. Es un prototipo funcional. Las ventas se guardan en el navegador y se copian a PostgreSQL; las mesas, los domicilios y los clientes siguen solo en el navegador. El inicio de sesión es de demostración y la factura electrónica es una simulación sin validez fiscal: no envía nada a la DIAN.

## Author

Jhon Alejandro Beleño Garzón · [github.com/JaponPLX](https://github.com/JaponPLX)
