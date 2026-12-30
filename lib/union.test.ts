import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import axios, { AxiosError } from "axios";
import { unirCuenta } from "./api.ts";
import { faltaEnUnion } from "./union.ts";

const DATOS = { clave: "Mi-Clave-1", correo: "ana@negocio.test", claveStarboard: " con espacio " };
const guardado = new Map<string, string>();
let estado: number;
let enviado: unknown;
Object.assign(globalThis, { localStorage: { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => guardado.set(k, v) } });
axios.defaults.adapter = async (config) => {
  enviado = JSON.parse(config.data as string);
  const r = { data: estado === 200 ? { token: "nuevo" } : { message: "No." }, status: estado, statusText: "", headers: {}, config };
  if (estado >= 400) throw new AxiosError("fallo", "ERR_BAD_REQUEST", config, null, r);
  return r;
};
beforeEach(() => { guardado.clear(); guardado.set("authToken", "viejo"); estado = 200; });

test("al unir se sigue dentro con la sesión nueva, y las claves van sin tocar", async () => {
  await unirCuenta(DATOS);
  assert.deepEqual(enviado, DATOS);
  assert.equal(guardado.get("authToken"), "nuevo");
  assert.deepEqual([...guardado.keys()], ["authToken"]);
});

test("si no se une, la sesión sigue siendo la misma", async () => {
  estado = 400;
  await assert.rejects(unirCuenta(DATOS), /No\./);
  assert.equal(guardado.get("authToken"), "viejo");
});

test("dice qué dato falta, en el orden del formulario", () => {
  assert.equal(faltaEnUnion(DATOS), null);
  assert.equal(faltaEnUnion({ clave: "", correo: "", claveStarboard: "" }), "Escribe tu contraseña de FinanceHom.");
  assert.equal(faltaEnUnion({ ...DATOS, correo: "ana" }), "Escribe el correo con el que entras en StarboardSilver.");
  assert.equal(faltaEnUnion({ ...DATOS, claveStarboard: "" }), "Escribe tu contraseña de StarboardSilver.");
});
