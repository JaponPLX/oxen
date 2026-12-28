// Pruebas del inicio de sesión contra un PostgreSQL real. Vacían las tablas sale y app_user.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import appModule from '../dist/app.js';
import authModule from '../dist/auth.js';
import dataSourceModule from '../dist/data-source.js';

const SECRET = 'clave-solo-para-pruebas-0123456789abcdef';
process.env.JWT_SECRET = SECRET;

const db = dataSourceModule.AppDataSource;
const PASSWORD = 'clave-de-prueba';
let server;
let api;
let admin;
let mesero;

const call = (method, path, { token, body } = {}) =>
  fetch(`${api}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
const login = (username, password = PASSWORD) => call('POST', '/auth/login', { body: { username, password } });
const tokenOf = async (username) => (await (await login(username)).json()).token;

const sale = (extra = {}) => ({
  id: 'OX-1', total: 31000, paymentMethod: 'nequi', amountPaid: 31000, change: 0,
  items: [{ productId: 1, name: 'Dali', price: 31000, quantity: 1 }],
  soldBy: 'Ana', timestamp: '2026-12-25T23:30:00.000Z', status: 'completed', ...extra,
});
const refund = { status: 'refunded', refundedAt: '2026-12-26T00:10:00.000Z', refundReason: 'Error', refundedBy: 'Ana' };

before(async () => {
  assert.match(String(db.options.database ?? db.options.url), /test/, 'La base de pruebas debe llevar "test" en el nombre');
  await db.initialize();
  await db.query('TRUNCATE sale, app_user');
  await authModule.createUser(db, { username: 'Jefe', password: PASSWORD, name: 'Jefe', role: 'admin' });
  await authModule.createUser(db, { username: 'ana', password: PASSWORD, name: 'Ana', role: 'mesero' });
  server = appModule.createApp(db).listen(0);
  api = `http://127.0.0.1:${server.address().port}/api`;
  admin = await tokenOf('jefe');
  mesero = await tokenOf('ana');
});
after(async () => {
  server?.close();
  if (db.isInitialized) await db.destroy();
});

test('entra con la contraseña correcta y no devuelve el hash', async () => {
  const res = await login(' JEFE ');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual({ ...body.user, id: 0 }, { id: 0, username: 'jefe', name: 'Jefe', role: 'admin' });
  assert.equal(JSON.stringify(body).includes('$2'), false);
});

test('la contraseña se guarda cifrada', async () => {
  const [row] = await db.query("SELECT password_hash FROM app_user WHERE username = 'jefe'");
  assert.match(row.password_hash, /^\$2[aby]\$12\$/);
});

test('contraseña mala y usuario inexistente responden igual', async () => {
  const wrong = await login('jefe', 'otra-clave');
  const unknown = await login('nadie');
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.deepEqual(await wrong.json(), await unknown.json());
});

test('rechaza un inicio de sesión sin datos', async () => {
  assert.equal((await call('POST', '/auth/login', { body: {} })).status, 400);
  assert.equal((await call('POST', '/auth/login', { body: { username: 'jefe', password: { $ne: 1 } } })).status, 400);
});

test('bloquea después de 5 intentos fallidos, aunque luego acierte', async () => {
  await authModule.createUser(db, { username: 'olvidadizo', password: PASSWORD, name: 'Olvidadizo', role: 'mesero' });
  for (let i = 0; i < 5; i++) assert.equal((await login('olvidadizo', 'mala')).status, 401);
  assert.equal((await login('olvidadizo')).status, 429);
  assert.equal((await login('ana')).status, 200);
});

test('sin sesión no se puede leer ni escribir', async () => {
  const requests = [
    ['GET', '/sales'], ['PUT', `/sales/${randomUUID()}`, sale()],
    ['GET', '/dishes'], ['POST', '/dishes', { name: 'X', price: 1 }], ['DELETE', '/dishes/1'],
    ['POST', '/users', { username: 'intruso', password: PASSWORD, name: 'X', role: 'admin' }],
  ];
  for (const [method, path, body] of requests) assert.equal((await call(method, path, { body })).status, 401, `${method} ${path}`);
});

test('rechaza tokens falsos, vencidos o sin firma', async () => {
  const user = { id: 1, username: 'jefe', name: 'Jefe', role: 'admin' };
  const tokens = [
    'basura',
    jwt.sign(user, 'otra-clave-cualquiera-0123456789abcdef'),
    jwt.sign(user, SECRET, { expiresIn: -1 }),
    jwt.sign(user, '', { algorithm: 'none' }),
  ];
  for (const token of tokens) assert.equal((await call('GET', '/sales', { token })).status, 401);
});

test('el mesero vende, pero no ve las ventas, ni devuelve, ni crea usuarios', async () => {
  const uid = randomUUID();
  assert.equal((await call('PUT', `/sales/${uid}`, { token: mesero, body: sale() })).status, 200);
  assert.equal((await call('GET', '/sales', { token: mesero })).status, 403);
  assert.equal((await call('PUT', `/sales/${uid}`, { token: mesero, body: sale(refund) })).status, 403);
  assert.equal((await call('POST', '/dishes', { token: mesero, body: { name: 'X', price: 1 } })).status, 403);
  assert.equal((await call('POST', '/users', { token: mesero, body: {} })).status, 403);

  const saved = await call('PUT', `/sales/${uid}`, { token: admin, body: sale(refund) });
  assert.equal((await saved.json()).status, 'refunded');
});

test('el administrador crea usuarios y se revisan los datos', async () => {
  const nuevo = { username: 'luis', password: PASSWORD, name: 'Luis', role: 'mesero' };
  assert.equal((await call('POST', '/users', { token: admin, body: nuevo })).status, 201);
  assert.equal((await login('luis')).status, 200);
  const invalid = [nuevo, { ...nuevo, username: 'a b' }, { ...nuevo, username: 'pedro', password: 'corta' }, { ...nuevo, username: 'pedro', role: 'dueño' }];
  for (const body of invalid) assert.equal((await call('POST', '/users', { token: admin, body })).status, 400);
});

test('ensureAdmin solo crea el administrador cuando no hay usuarios', async () => {
  process.env.ADMIN_USERNAME = 'dueno';
  process.env.ADMIN_PASSWORD = PASSWORD;
  await authModule.ensureAdmin(db);
  assert.equal((await login('dueno')).status, 401);
  await db.query('TRUNCATE app_user');
  await authModule.ensureAdmin(db);
  assert.equal((await login('dueno')).status, 200);
});

test('no acepta una clave JWT ausente o corta', () => {
  for (const value of ['', 'secret']) {
    process.env.JWT_SECRET = value;
    assert.throws(() => authModule.jwtSecret(), /JWT_SECRET/);
  }
  process.env.JWT_SECRET = SECRET;
});
