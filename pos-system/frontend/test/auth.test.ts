import { clearStorage } from "./helpers.ts";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { needsNewSession, signIn, signOut } from "../src/data/auth.ts";
import { getApiToken, setSalesApi } from "../src/data/salesSync.ts";
import { getAuthSession } from "../src/data/store.ts";

let calls: any[] = [];
const respond = (status: number, body: unknown = {}) => {
  (globalThis as any).fetch = async (url: string, init: any) => {
    calls.push({ url, body: JSON.parse(init.body) });
    return { ok: status < 400, status, json: async () => body };
  };
};

beforeEach(() => {
  clearStorage();
  calls = [];
  setSalesApi("/api");
});

test("con la API, guarda el token y aplica los permisos del rol", async () => {
  respond(200, { token: "t1", user: { id: 7, username: "ana", name: "Ana", role: "mesero" } });
  const res = await signIn("ana", "clave");
  assert.equal(calls[0].url, "/api/auth/login");
  assert.equal(res.user?.canRefund, false);
  assert.equal(getApiToken(), "t1");
  assert.equal(getAuthSession()?.name, "Ana");
  assert.equal(needsNewSession(), false);

  signOut();
  assert.equal(getApiToken(), null);
  assert.equal(getAuthSession(), null);
});

test("con la API, las cuentas de demostración no sirven", async () => {
  respond(401);
  const res = await signIn("oxenadmin", "oxenadmin2026");
  assert.equal(res.success, false);
  assert.equal(getAuthSession(), null);
});

test("sin conexión no deja entrar", async () => {
  (globalThis as any).fetch = async () => { throw new TypeError("sin red"); };
  assert.equal((await signIn("ana", "clave")).success, false);
});

test("sin la API usa las cuentas de demostración y no llama al servidor", async () => {
  setSalesApi(null);
  respond(500);
  assert.equal((await signIn("oxenadmin", "oxenadmin2026")).success, true);
  assert.equal(calls.length, 0);
  assert.equal(needsNewSession(), false);
});
