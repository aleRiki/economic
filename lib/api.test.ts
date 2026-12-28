import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { api, SesionCaducada } from "./api.ts";

let token: string | null;
let enviado: InternalAxiosRequestConfig | undefined;
/** `null` imita una red caída: axios falla sin respuesta. */
let respuesta: { status: number; data?: unknown } | null;

Object.assign(globalThis, { localStorage: { getItem: (k: string) => (k === "authToken" ? token : null) } });
axios.defaults.adapter = async (config) => {
  enviado = config;
  if (!respuesta) throw new AxiosError("Network Error", "ERR_NETWORK", config);
  const r = { data: respuesta.data, status: respuesta.status, statusText: "", headers: {}, config };
  if (respuesta.status >= 400) throw new AxiosError("fallo", "ERR_BAD_REQUEST", config, null, r);
  return r;
};
beforeEach(() => { token = "abc"; enviado = undefined; respuesta = { status: 200, data: [] }; });

const fallo = () => api("POST", "/transaction", {}).then(
  () => assert.fail("debía fallar"),
  (e: Error & { status?: number }) => e,
);

test("envía el token en la cabecera Authorization", async () => {
  respuesta = { status: 200, data: [1] };
  assert.deepEqual(await api("GET", "/card"), [1]);
  assert.equal(enviado!.headers.Authorization, "Bearer abc");
  assert.match(enviado!.url!, /\/card$/);
});

test("sin token no llama al servidor y la sesión cuenta como caducada", async () => {
  token = null;
  const e = await fallo();
  assert.ok(e instanceof SesionCaducada);
  assert.equal(e.message, "Inicia sesión para continuar.");
  assert.equal(e.status, 401);
  assert.equal(enviado, undefined);
});

test("un 401 es una sesión caducada", async () => {
  respuesta = { status: 401, data: { message: "Unauthorized" } };
  const e = await fallo();
  assert.ok(e instanceof SesionCaducada);
  assert.equal(e.message, "Tu sesión ha caducado. Inicia sesión de nuevo.");
  assert.equal(e.status, 401);
});

test("un 403 genérico se explica como falta de permisos", async () => {
  for (const data of [{ message: "Forbidden resource" }, {}, undefined]) {
    respuesta = { status: 403, data };
    const e = await fallo();
    assert.equal(e.message, "Solo un administrador puede hacer este cambio.");
    assert.equal(e.status, 403);
  }
});

test("un 403 con texto propio de la API lo muestra", async () => {
  respuesta = { status: 403, data: { message: "Solo el dueño puede borrar esta cuenta." } };
  const e = await fallo();
  assert.equal(e.message, "Solo el dueño puede borrar esta cuenta.");
  assert.equal(e.status, 403);
});

test("sin red avisa y no hay código de respuesta", async () => {
  respuesta = null;
  const e = await fallo();
  assert.equal(e.message, "No hay conexión con el servidor. Comprueba tu red y vuelve a intentarlo.");
  assert.equal(e.status, undefined);
});

test("une los mensajes de validación y conserva el código", async () => {
  respuesta = { status: 400, data: { message: ["amount must be positive", "category is required"] } };
  const e = await fallo();
  assert.equal(e.message, "amount must be positive. category is required");
  assert.equal(e.status, 400);
});

test("traduce el saldo insuficiente", async () => {
  respuesta = { status: 400, data: { message: "Insufficient funds on the card." } };
  assert.equal((await fallo()).message, "La tarjeta no tiene saldo suficiente para este gasto.");
});

test("un 500 sin mensaje da un texto general y conserva el código", async () => {
  respuesta = { status: 500, data: "" };
  const e = await fallo();
  assert.equal(e.message, "El servidor no pudo completar la operación. Vuelve a intentarlo.");
  assert.equal(e.status, 500);
});
