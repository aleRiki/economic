import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import axios, { AxiosError } from "axios";
import { entradaLista } from "./api.ts";
import { esperarEntrada } from "./despertar.ts";

let responde: () => [number, unknown];
beforeEach(() => { responde = () => [200, { lista: true }]; });
axios.defaults.adapter = async (config) => {
  const [status, data] = responde();
  const r = { data, status, statusText: "", headers: {}, config };
  if (status === 0) throw new AxiosError("sin red", "ERR_NETWORK", config);
  if (status >= 400) throw new AxiosError("fallo", "ERR_BAD_REQUEST", config, null, r);
  return r;
};

test("espera hasta que contesta, aunque antes falle", async () => {
  const respuestas = [() => Promise.reject(new Error("dormido")), () => Promise.resolve(false), () => Promise.resolve(true)];
  let veces = 0;
  await esperarEntrada(() => respuestas[veces++](), { pausaMs: 1 });
  assert.equal(veces, 3);
});

test("no espera para siempre ni sigue si se cierra la pantalla", async () => {
  await esperarEntrada(async () => false, { pausaMs: 1, maximoMs: 20 });
  let veces = 0;
  await esperarEntrada(async () => { veces++; return false; }, { pausaMs: 1, seguir: () => veces < 2 });
  assert.equal(veces, 2);
});

test("solo espera si el servidor lo pide o no contesta", async () => {
  assert.equal(await entradaLista(), true);
  responde = () => [200, { lista: false }];
  assert.equal(await entradaLista(), false);
  // Una API anterior, sin esa ruta, no debe dejar a nadie esperando.
  responde = () => [404, {}];
  assert.equal(await entradaLista(), true);
  responde = () => [503, {}];
  assert.equal(await entradaLista(), false);
  responde = () => [0, {}];
  assert.equal(await entradaLista(), false);
});
