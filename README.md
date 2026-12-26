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
- **Cash closing:** totals by payment method, expenses, counted cash and the difference. It will not close while tables or deliveries are still unpaid.
- **Roles:** administrator and waiter, with different permissions.

## Current status

This is a working prototype, not production software.

| Area | Today |
|---|---|
| Orders, customers and closings | Stored in the browser (`localStorage`), so each device has its own data |
| Backend | REST API with CRUD for dishes on PostgreSQL. The frontend does not use it yet |
| Login | Demo accounts checked in the browser. Not secure for real use |
| Electronic invoice (DIAN) | Simulation only. It has no tax validity and nothing is sent to DIAN |
| Automated tests | None yet |

## Next steps

1. Move orders, customers and closings from the browser to PostgreSQL through the API.
2. Replace the demo login with real authentication and hashed passwords.
3. Add automated tests for totals, refunds and cash closing.
4. Run tests on every push with GitHub Actions.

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

The demo accounts are in `pos-system/frontend/src/data/store.ts`.

## Project structure

```
pos-system/
├── frontend/src/
│   ├── components/   # tables, deliveries, payment, receipts, cash closing
│   └── data/         # menu and business rules (store.ts)
└── backend/src/      # Express API and TypeORM entity
```

## Resumen en español

Sistema de punto de venta para un restaurante pequeño: mesas, domicilios, cobros, recibos de 80 mm y cierre de caja. Es un prototipo funcional. Los pedidos se guardan en el navegador, el inicio de sesión es de demostración y la factura electrónica es una simulación sin validez fiscal: no envía nada a la DIAN.

## Author

Jhon Alejandro Beleño Garzón · [github.com/JaponPLX](https://github.com/JaponPLX)
