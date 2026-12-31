// Pruebas contra un PostgreSQL real. Vacían la base: su nombre debe llevar "test".
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID as uuid } from 'node:crypto';

process.env.SETUP_CODE = 'codigo-de-prueba';
const { default: appModule } = await import('../dist/app.js');
const { default: dataSourceModule } = await import('../dist/data-source.js');
const { default: authModule } = await import('../dist/auth.js');
const db = dataSourceModule.AppDataSource;
let server, api;

/** Un equipo con su propia sesión. */
function client() {
  let cookie = '';
  const call = async (method, path, body, headers = {}) => {
    const res = await fetch(api + path, {
      method, headers: { 'Content-Type': 'application/json', 'X-Mesavia': '1', cookie, ...headers },
      body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    });
    const set = res.headers.get('set-cookie');
    if (set) { call.rawCookie = set; cookie = set.split(';')[0]; }
    const text = await res.text();
    return { status: res.status, body: text ? JSON.parse(text) : null };
  };
  call.cookie = () => cookie;
  return call;
}
const PASS = 'una-clave-larga-1';
async function login(username, password = PASS) {
  const c = client();
  const r = await c('POST', '/auth/login', { username, password });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return c;
}
/** Crea un usuario y cambia su contraseña temporal. */
async function newUser(by, username, role, branchIds) {
  const r = await by('POST', '/users', { username, name: username, role, branchIds });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const c = await login(username, r.body.temporaryPassword);
  assert.equal((await c('GET', '/products')).status, 403, 'la contraseña temporal no debe servir para trabajar');
  assert.equal((await c('POST', '/auth/password', { current: r.body.temporaryPassword, next: PASS })).status, 200);
  return c;
}

const burger = { productId: 1, name: 'Hamburguesa', price: 20000, quantity: 2 };
const soda = { productId: 2, name: 'Gaseosa', price: 5000, quantity: 1 };
const sum = (items) => items.reduce((n, i) => n + i.price * i.quantity, 0);
const saleOf = (items, extra = {}) => ({
  uid: uuid(), id: 'M-1', items, total: sum(items), paymentMethod: 'efectivo', amountPaid: sum(items), change: 0,
  soldBy: 'Ana', timestamp: new Date().toISOString(), ...extra,
});
const tableOf = (n, items, extra = {}) => ({ tableId: n, tableName: `Mesa ${n}`, items, openedAt: new Date().toISOString(), openedBy: 'Ana', saleUid: uuid(), ...extra });
const op = (kind, key, version, data, extra = {}) => ({ id: uuid(), kind, key: String(key), version, data, ...extra });
const deliveryOf = (status, saleUid) => ({
  id: 'D1', orderNumber: 'DOM-1', customer: { id: 'C1', name: 'Luz', phone: '300', address: 'Calle 1', neighborhood: '', ordersCount: 1, lastOrderDate: new Date().toISOString() },
  customerName: 'Luz', customerPhone: '300', customerAddress: 'Calle 1', items: [soda], subtotal: 5000, deliveryFee: 4000, total: 9000,
  paymentMethod: 'efectivo', status, createdAt: new Date().toISOString(), saleUid,
});

before(async () => {
  await db.initialize();
  assert.match(String(db.driver.database), /test/, 'La base de pruebas debe llevar "test" en el nombre');
  await db.query('TRUNCATE business, app_user, branch, sale, branch_doc, applied_op, cash_closing, product, audit_log, user_session CASCADE');
  server = appModule.createApp(db).listen(0);
  api = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => { server?.close(); await db.destroy(); });

test('Mesavia', async (t) => {
  const setup = { code: 'codigo-de-prueba', businessName: 'La Loma', branchName: 'Centro', country: 'CO', name: 'Dueña', username: 'duena', password: PASS };
  let owner, admin, waiter, centro, norte, rival, rivalBranch;

  await t.test('la instalación pide el código y solo ocurre una vez', async () => {
    const c = client();
    assert.equal((await c('GET', '/setup')).body.needed, true);
    assert.equal((await c('POST', '/setup', { ...setup, code: 'otro' })).status, 403);
    assert.equal((await c('POST', '/setup', { ...setup, password: 'corta' })).status, 400);
    assert.equal((await c('POST', '/setup', setup)).status, 201);
    assert.equal((await c('POST', '/setup', { ...setup, username: 'intruso' })).status, 409);
    owner = await login('duena');
  });

  await t.test('sin sesión no se ve ni se cambia nada', async () => {
    const c = client();
    for (const [m, p] of [['GET', '/auth/me'], ['GET', '/products'], ['GET', '/users'], ['GET', '/report?from=2026-01-01&to=2026-01-02'], ['POST', `/branches/${uuid()}/sync`], ['PUT', '/business']]) {
      assert.equal((await c(m, p, m === 'GET' ? undefined : {})).status, 401, p);
    }
  });

  await t.test('la sesión es una cookie que la página no puede leer, y otra web no puede usarla', async () => {
    assert.match(owner.rawCookie, /HttpOnly/);
    assert.match(owner.rawCookie, /SameSite=Strict/);
    const res = await fetch(api + '/auth/logout', { method: 'POST', headers: { cookie: owner.cookie() } });
    assert.equal(res.status, 403);
    assert.equal((await owner('GET', '/auth/me')).status, 200);
  });

  await t.test('las contraseñas y las sesiones no quedan legibles en la base', async () => {
    const [u] = await db.query('SELECT password_hash FROM app_user');
    assert.match(u.password_hash, /^scrypt\$/);
    assert.ok(!u.password_hash.includes(PASS));
    const rows = await db.query('SELECT token_hash FROM user_session');
    assert.ok(rows.every((r) => !owner.cookie().includes(r.token_hash)));
  });

  await t.test('sucursales, usuarios y productos', async () => {
    centro = (await owner('GET', '/auth/me')).body.branches[0].id;
    norte = (await owner('POST', '/branches', { name: 'Norte', tableCount: 5 })).body.id;
    assert.equal((await owner('POST', '/branches', { name: 'Norte', tableCount: 5 })).status, 409);
    admin = await newUser(owner, 'admin.norte', 'admin', [norte]);
    waiter = await newUser(owner, 'mesera', 'waiter', [centro]);
    const p = await owner('POST', '/products', { products: [{ name: 'Hamburguesa', price: 20000, category: 'Comida' }, { name: 'Gaseosa', price: 5000, category: 'Bebidas' }] });
    assert.equal(p.status, 201);
    [burger.productId, soda.productId] = p.body.map((x) => x.id);
    assert.equal((await owner('POST', '/products', { products: [{ name: 'X', price: 1, category: 'Y', image: 'javascript:alert(1)' }] })).status, 400);
  });

  await t.test('cada persona solo entra a sus sucursales y a lo de su rol', async () => {
    assert.equal((await waiter('POST', `/branches/${norte}/sync`, { since: 0 })).status, 403);
    assert.equal((await admin('POST', `/branches/${centro}/sync`, { since: 0 })).status, 403);
    assert.equal((await owner('POST', `/branches/${norte}/sync`, { since: 0 })).status, 200);
    for (const [m, p] of [['GET', '/users'], ['GET', '/audit'], ['POST', '/products'], ['POST', `/branches/${centro}/closings`]]) {
      assert.equal((await waiter(m, p, m === 'GET' ? undefined : {})).status, 403, p);
    }
    assert.equal((await admin('POST', '/users', { username: 'x.dueno', name: 'x', role: 'owner', branchIds: [] })).status, 400);
    assert.equal((await admin('POST', '/users', { username: 'x.centro', name: 'x', role: 'waiter', branchIds: [centro] })).status, 403);
    const ownerId = (await owner('GET', '/auth/me')).body.user.id;
    assert.equal((await admin('POST', `/users/${ownerId}/reset-password`)).status, 403);
    assert.equal((await admin('PUT', '/business', {})).status, 403);
    assert.equal((await admin('POST', '/branches', { name: 'Mía', tableCount: 1 })).status, 403);
  });

  await t.test('un negocio no ve ni toca los datos de otro', async () => {
    await db.transaction((tx) => authModule.createBusiness(tx, { businessName: 'Rival', branchName: 'Única', country: 'GB', name: 'R', username: 'rival', password: PASS }));
    rival = await login('rival');
    const me = (await rival('GET', '/auth/me')).body;
    rivalBranch = me.branches[0].id;
    assert.equal(me.business.currency, 'GBP');
    assert.deepEqual((await rival('GET', '/products')).body, []);
    assert.equal((await rival('GET', '/users')).body.length, 1);
    assert.equal((await rival('POST', `/branches/${centro}/sync`, { since: 0 })).status, 403);
    assert.equal((await rival('PUT', `/branches/${centro}`, { name: 'Robada' })).status, 404);
    assert.equal((await rival('DELETE', `/products/${burger.productId}`)).status, 404);
    assert.equal((await rival('PUT', `/products/${burger.productId}`, { name: 'x', price: 1, category: 'x' })).status, 404);
    const waiterId = (await owner('GET', '/users')).body.find((u) => u.username === 'mesera').id;
    assert.equal((await rival('POST', `/users/${waiterId}/reset-password`)).status, 404);
    assert.equal((await rival('POST', '/users', { username: 'espia', name: 'x', role: 'waiter', branchIds: [centro] })).status, 403);
    assert.ok(!(await rival('GET', '/audit')).body.some((a) => a.branch === 'Norte'));
  });

  const sync = async (c, body, branch = centro) => {
    const r = await c('POST', `/branches/${branch}/sync`, { since: 0, ...body });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    return r.body;
  };

  await t.test('una mesa abierta en un equipo se ve en otro, y solo en su sucursal', async () => {
    const r = await sync(waiter, { ops: [op('table', 1, 0, tableOf(1, [burger]))] });
    assert.equal(r.results[0].status, 'ok');
    assert.equal((await sync(owner, {})).docs[0].data.items[0].name, 'Hamburguesa');
    assert.equal((await sync(owner, {}, norte)).docs.length, 0);
    assert.equal((await sync(owner, { since: r.seq })).docs.length, 0, 'solo llega lo nuevo');
  });

  await t.test('dos equipos no se pisan, y repetir un envío no lo aplica dos veces', async () => {
    const first = op('table', 2, 0, tableOf(2, [burger]));
    assert.equal((await sync(waiter, { ops: [first] })).results[0].status, 'ok');
    assert.deepEqual((await sync(waiter, { ops: [first] })).results[0], { id: first.id, status: 'ok', version: 1 });
    const late = await sync(owner, { ops: [op('table', 2, 0, tableOf(2, [soda]))] });
    assert.equal(late.results[0].status, 'conflict');
    assert.equal(late.docs.find((d) => d.key === '2').data.items[0].name, 'Hamburguesa');
  });

  await t.test('un mesero no puede vaciar una mesa sin cobrarla', async () => {
    const all = (await sync(owner, {})).docs.find((d) => d.key === '1');
    for (const extra of [{ reason: 'cancelled' }, {}, { reason: 'paid', ref: uuid() }, { reason: 'moved', ref: 'table/2' }]) {
      const r = await sync(waiter, { ops: [op('table', 1, 1, null, extra)] });
      assert.equal(r.results[0].status, extra.reason === 'moved' ? 'ok' : 'rejected', JSON.stringify(extra));
      if (extra.reason === 'moved') break;
    }
    assert.ok(all);
    // La mesa 2 tenía los mismos productos, así que ese traslado era válido. Con productos distintos no lo es.
    await sync(waiter, { ops: [op('table', 3, 0, tableOf(3, [burger, soda]))] });
    const bad = await sync(waiter, { ops: [op('table', 3, 1, null, { reason: 'moved', ref: 'table/2' })] });
    assert.equal(bad.results[0].status, 'rejected');
  });

  await t.test('cobrar libera la mesa, y una venta no sirve para vaciar dos mesas', async () => {
    const s = saleOf([burger], { tableNumber: 2 });
    const r = await sync(waiter, { sales: [s], ops: [op('table', 2, 1, null, { reason: 'paid', ref: s.uid })] });
    assert.deepEqual([r.saleResults[0].status, r.results[0].status], ['ok', 'ok']);
    await sync(waiter, { ops: [op('table', 4, 0, tableOf(4, [burger]))] });
    const again = await sync(waiter, { ops: [op('table', 4, 1, null, { reason: 'paid', ref: s.uid })] });
    assert.equal(again.results[0].status, 'rejected');
    assert.equal((await sync(waiter, { sales: [s] })).sales.length, 1, 'reintentar no duplica');
    const twice = await sync(owner, { sales: [{ ...saleOf([soda]), uid: s.uid }] });
    assert.equal(twice.saleResults[0].status, 'rejected');
  });

  await t.test('rechaza ventas cuyas cuentas no cuadran y no frena a las demás', async () => {
    const bad = [
      saleOf([burger], { total: 1 }), saleOf([]), saleOf([burger], { paymentMethod: 'bitcoin' }), saleOf([burger], { amountPaid: 5 }),
      saleOf([{ ...burger, quantity: -1 }]), saleOf([burger], { uid: 'x' }), saleOf([burger], { timestamp: '2999-01-01' }), saleOf([{ ...burger, name: 'a\u0000b' }]), null,
    ];
    const good = saleOf([soda], { paymentMethod: 'nequi' });
    const r = await sync(waiter, { sales: [...bad, good] });
    assert.deepEqual(r.saleResults.map((x) => x.status), [...bad.map(() => 'rejected'), 'ok']);
    assert.equal((await waiter('POST', `/branches/${centro}/sync`, '{mal')).status, 400);
  });

  await t.test('un precio cambiado y un descuento quedan en el registro', async () => {
    await sync(waiter, { sales: [saleOf([{ ...soda, price: 100 }]), saleOf([burger], { discount: 10000, total: 30000, amountPaid: 30000 })] });
    const actions = (await owner('GET', '/audit')).body.map((a) => a.action);
    assert.ok(actions.includes('venta.precio_distinto'));
    assert.ok(actions.includes('venta.descuento'));
  });

  await t.test('devoluciones y gastos: solo administradores', async () => {
    const s = saleOf([soda]);
    await sync(waiter, { sales: [s] });
    assert.equal((await waiter('POST', `/branches/${centro}/sales/${s.uid}/refund`, { reason: 'x' })).status, 403);
    assert.equal((await owner('POST', `/branches/${norte}/sales/${s.uid}/refund`, { reason: 'x' })).status, 404);
    assert.equal((await owner('POST', `/branches/${centro}/sales/${s.uid}/refund`, { reason: 'Error' })).body.status, 'refunded');
    assert.equal((await owner('POST', `/branches/${centro}/sales/${s.uid}/refund`, { reason: 'Error' })).status, 409);
    const e = { id: 'G1', description: 'Hielo', amount: 8000, paymentMethod: 'efectivo', timestamp: new Date().toISOString(), createdBy: 'x' };
    assert.equal((await sync(waiter, { ops: [op('expense', 'G1', 0, e)] })).results[0].status, 'rejected');
    assert.equal((await sync(owner, { ops: [op('expense', 'G1', 0, e)] })).results[0].status, 'ok');
    assert.equal((await sync(owner, { ops: [op('expense', 'G1', 1, null)] })).results[0].status, 'rejected');
  });

  await t.test('un domicilio no se entrega sin su venta', async () => {
    const saleUid = uuid();
    await sync(waiter, { ops: [op('delivery', 'D1', 0, deliveryOf('preparacion', saleUid))] });
    assert.equal((await sync(waiter, { ops: [op('delivery', 'D1', 1, deliveryOf('entregado', saleUid))] })).results[0].status, 'rejected');
    const s = saleOf([soda], { uid: saleUid, deliveryFee: 4000, total: 9000, amountPaid: 9000 });
    assert.equal((await sync(waiter, { sales: [s], ops: [op('delivery', 'D1', 1, deliveryOf('entregado', saleUid))] })).results[0].status, 'ok');
    assert.equal((await sync(waiter, { ops: [op('delivery', 'D1', 2, deliveryOf('cancelado', saleUid))] })).results[0].status, 'rejected');
  });

  await t.test('el cierre suma lo que hay en el servidor y no deja cuentas abiertas', async () => {
    assert.equal((await owner('POST', `/branches/${centro}/closings`, { actualCashCounted: 0 })).status, 409);
    const open = (await sync(owner, {})).docs.filter((d) => d.kind === 'table');
    await sync(owner, { ops: open.map((d) => op('table', d.key, d.version, null, { reason: 'cancelled' })) });
    // Efectivo: 40000 (mesa 2) + 100 + 30000 + 9000 = 79100. Gasto: 8000. Nequi: 5000.
    const c = await owner('POST', `/branches/${centro}/closings`, { actualCashCounted: 71000 });
    assert.equal(c.status, 201);
    assert.equal(c.body.totalCash, 79100);
    assert.equal(c.body.totalNequi, 5000);
    assert.equal(c.body.totalSales, 84100);
    assert.equal(c.body.totalRefunded, 5000);
    assert.equal(c.body.cashDifference, -100);
    const now = await sync(owner, {});
    assert.deepEqual([now.sales.length, now.docs.length], [0, 0]);
    const [{ uid }] = await db.query("SELECT uid FROM sale WHERE status = 'completed' LIMIT 1");
    assert.equal((await owner('POST', `/branches/${centro}/sales/${uid}/refund`, { reason: 'tarde' })).status, 409);
  });

  await t.test('el informe separa las sucursales', async () => {
    await sync(owner, { sales: [saleOf([burger])] }, norte);
    const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
    const r = (await owner('GET', `/report?from=${day(-1)}&to=${day(1)}`)).body;
    assert.deepEqual(Object.fromEntries(r.branches.map((b) => [b.name, b.total])), { Centro: 84100, Norte: 40000 });
    assert.deepEqual((await admin('GET', `/report?from=${day(-1)}&to=${day(1)}`)).body.branches.map((b) => b.name), ['Norte']);
    assert.equal((await owner('GET', "/report?from=2026-01-01'--&to=2026-01-02")).status, 400);
  });

  await t.test('no se apaga una sucursal con la caja abierta', async () => {
    assert.equal((await owner('PUT', `/branches/${norte}`, { name: 'Norte', active: false })).status, 409);
    assert.equal((await owner('POST', `/branches/${norte}/closings`, { actualCashCounted: 40000 })).status, 201);
    assert.equal((await owner('PUT', `/branches/${norte}`, { name: 'Norte', active: false })).status, 200);
    assert.equal((await admin('POST', `/branches/${norte}/sync`, { since: 0 })).status, 403);
  });

  await t.test('solo el dueño organiza las mesas, sin perder cuentas abiertas ni pisar a otro', async () => {
    const now = async (who = owner) => (await who('GET', '/auth/me')).body.branches.find((b) => b.id === centro).tables;
    const put = (who, tables, base) => who('PUT', `/branches/${centro}/tables`, { tables, base });
    const base = await now();
    assert.equal(base.length, 8);
    const more = [...base, { id: 9, name: 'Barra', zone: 'Terraza', col: 5, row: 0 }];
    for (const who of [waiter, admin]) assert.equal((await put(who, more, base)).status, 403);
    const other = await login('rival');
    assert.equal((await put(other, more, base)).status, 404);
    assert.deepEqual(await now(), base);

    const version = (await owner('POST', `/branches/${centro}/sync`, { since: 0 })).body.businessVersion;
    assert.equal((await put(owner, more, base)).status, 200);
    assert.deepEqual(await now(waiter), more, 'el mesero ve la mesa nueva');
    assert.ok((await waiter('POST', `/branches/${centro}/sync`, { since: 0 })).body.businessVersion > version, 'avisa a los demás equipos');
    assert.equal((await put(owner, base, base)).status, 409, 'otra persona ya lo cambió');

    const bad = (t) => put(owner, [...more, { id: 10, name: 'Otra', zone: 'Salón', col: 5, row: 5, ...t }], more).then((r) => r.status);
    for (const t of [{ id: 9 }, { name: 'barra' }, { col: 0, row: 0 }, { col: 6 }, { row: -1 }, { name: '' }, { zone: '' }, { id: 1.5 }]) assert.equal(await bad(t), 400, JSON.stringify(t));
    assert.equal((await put(owner, [], more)).status, 400);

    const table = (version, data, extra) => waiter('POST', `/branches/${centro}/sync`, { since: 0, ops: [op('table', 9, version, data, extra)] });
    assert.equal((await table(0, tableOf(9, [soda]))).body.results[0].status, 'ok');
    const blocked = await put(owner, base, more);
    assert.equal(blocked.status, 409);
    assert.match(blocked.body.error, /Barra/);
    const renamed = more.map((x) => (x.id === 9 ? { ...x, name: 'Barra 1', col: 0 } : x));
    assert.equal((await put(owner, renamed, more)).status, 200, 'sí se puede mover y renombrar con la cuenta abierta');
    await owner('POST', `/branches/${centro}/sync`, { since: 0, ops: [op('table', 9, 1, null, { reason: 'cancelled' })] });
    assert.equal((await put(owner, base, renamed)).status, 200);
    assert.ok((await owner('GET', '/audit')).body.some((a) => a.action === 'sucursal.mesas' && a.detail.quitadas.includes('Barra 1')));
  });

  await t.test('quitar el acceso o restablecer la contraseña saca a la persona de inmediato', async () => {
    const u = (await owner('GET', '/users')).body.find((x) => x.username === 'mesera');
    const reset = await owner('POST', `/users/${u.id}/reset-password`);
    assert.equal((await waiter('GET', '/auth/me')).status, 401);
    const again = await login('mesera', reset.body.temporaryPassword);
    assert.equal((await owner('PUT', `/users/${u.id}`, { name: 'Mesera', role: 'waiter', branchIds: [centro], active: false })).status, 200);
    assert.equal((await again('GET', '/auth/me')).status, 401);
    assert.equal((await client()('POST', '/auth/login', { username: 'mesera', password: reset.body.temporaryPassword })).status, 401);
  });

  await t.test('salir cierra la sesión también en el servidor', async () => {
    const old = rival.cookie();
    await rival('POST', '/auth/logout');
    assert.equal((await client()('GET', '/auth/me', undefined, { cookie: old })).status, 401);
  });

  await t.test('tras varios intentos fallidos la cuenta se bloquea', async () => {
    const c = client();
    for (let i = 0; i < 8; i++) assert.equal((await c('POST', '/auth/login', { username: 'rival', password: 'mala' })).status, 401);
    assert.equal((await c('POST', '/auth/login', { username: 'rival', password: PASS })).status, 401, 'bloqueada aunque la clave sea buena');
    await db.query("UPDATE app_user SET locked_until = now() - interval '1 second' WHERE username = 'rival'");
    assert.equal((await c('POST', '/auth/login', { username: 'rival', password: PASS })).status, 200);
  });
});
