// Pruebas contra un PostgreSQL real. Usan DATABASE_URL o DB_HOST y vacían las tablas sale y app_user:
// no las ejecutes contra una base con ventas de verdad.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import appModule from '../dist/app.js';
import authModule from '../dist/auth.js';
import dataSourceModule from '../dist/data-source.js';

process.env.JWT_SECRET = 'clave-solo-para-pruebas-0123456789abcdef';

const db = dataSourceModule.AppDataSource;
let server;
let api;
let admin; // cabeceras con la sesión del administrador

const sale = (extra = {}) => ({
  id: 'OX-1', total: 62000, paymentMethod: 'efectivo', amountPaid: 70000, change: 8000,
  items: [{ productId: 1, name: 'Dali', price: 31000, quantity: 2 }],
  tableName: 'Mesa 3', soldBy: 'Ana', timestamp: '2026-12-25T23:30:00.000Z', status: 'completed', ...extra,
});
const refund = { status: 'refunded', refundedAt: '2026-12-26T00:10:00.000Z', refundReason: 'Error', refundedBy: 'Admin' };

const put = (uid, body) =>
  fetch(`${api}/sales/${uid}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...admin },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
const list = async () => (await fetch(`${api}/sales`, { headers: admin })).json();

before(async () => {
  assert.match(String(db.options.database ?? db.options.url), /test/, 'La base de pruebas debe llevar "test" en el nombre');
  server = appModule.createApp(db).listen(0);
  api = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  server?.close();
  if (db.isInitialized) await db.destroy();
});

test('sin base de datos responde 503 y el servidor sigue en pie', async () => {
  assert.equal((await fetch(`${api}/sales`)).status, 503);
  assert.equal((await fetch(`${api}/dishes`)).status, 503);
  assert.deepEqual(await (await fetch(`${api}/health`)).json(), { status: 'ok', database: false });
});

test('con base de datos', async (t) => {
  await db.initialize();
  await db.query('TRUNCATE app_user');
  const user = { username: 'jefe', password: 'clave-de-prueba', name: 'Jefe', role: 'admin' };
  await authModule.createUser(db, user);
  const session = await fetch(`${api}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(user),
  });
  admin = { Authorization: `Bearer ${(await session.json()).token}` };
  t.beforeEach(() => db.query('TRUNCATE sale'));

  await t.test('las migraciones crean las tablas', async () => {
    assert.deepEqual(await (await fetch(`${api}/dishes`, { headers: admin })).json(), []);
    assert.deepEqual(await list(), []);
  });

  await t.test('guarda una venta completa', async () => {
    const uid = randomUUID();
    assert.equal((await put(uid, sale())).status, 200);
    const [saved] = await list();
    assert.equal(saved.uid, uid);
    assert.equal(saved.total, 62000);
    assert.equal(saved.soldAt, '2026-12-25T23:30:00.000Z');
    assert.deepEqual(saved.items, sale().items);
  });

  await t.test('repetir el envío no duplica la venta', async () => {
    const uid = randomUUID();
    const results = await Promise.all([1, 2, 3].map(() => put(uid, sale())));
    assert.deepEqual(results.map((r) => r.status), [200, 200, 200]);
    assert.equal((await list()).length, 1);
  });

  await t.test('una devolución no se deshace con un reintento atrasado', async () => {
    const uid = randomUUID();
    await put(uid, sale());
    await put(uid, sale(refund));
    await put(uid, sale());
    const [saved] = await list();
    assert.equal(saved.status, 'refunded');
    assert.equal(saved.refundReason, 'Error');
  });

  await t.test('una venta guardada no puede cambiar de valor', async () => {
    const uid = randomUUID();
    await put(uid, sale());
    await put(uid, sale({ ...refund, total: 1 }));
    assert.equal((await list())[0].total, 62000);
  });

  await t.test('rechaza ventas inválidas', async () => {
    const uid = randomUUID();
    const invalid = [
      ['no-es-uuid', sale()],
      [uid, sale({ items: [] })],
      [uid, sale({ total: -1 })],
      [uid, sale({ total: 10.5 })],
      [uid, sale({ paymentMethod: 'bitcoin' })],
      [uid, sale({ timestamp: 'ayer' })],
      [uid, sale({ status: 'refunded' })],
      [uid, '{mal json'],
    ];
    for (const [id, body] of invalid) assert.equal((await put(id, body)).status, 400, JSON.stringify(body));
    assert.equal((await list()).length, 0);
  });
});
