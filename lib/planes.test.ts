import { test } from "node:test";
import assert from "node:assert/strict";
import { avanceMeta, planMeta, previsionMes, ritmoPresupuesto } from "./planes.ts";
import type { Movimiento } from "./finanzas.ts";

process.env.TZ = "America/Havana";
const tasas = { USD: 1, EUR: 1.1 };
const hoy = new Date(2026, 11, 10, 9);
const mov = (tipo: "deposit" | "withdraw", amount: number, mes: number, dia: number, cardId = 1): Movimiento => ({
  id: 1, transactionType: tipo, category: "rent", amount, createAt: new Date(2026, mes - 1, dia, 23).toISOString(), description: "",
  card: { id: cardId, number: "1", account: { id: 1, name: "c", type: "USD" } },
});

test("prevé el cierre del mes al ritmo de gasto actual", () => {
  const p = previsionMes([mov("deposit", 1000, 12, 1), mov("withdraw", 200, 12, 5), mov("withdraw", 900, 11, 30)], tasas, 5000, hoy);
  assert.equal(p.ritmo, 20);
  assert.equal(p.restantes, 21);
  assert.equal(p.gastos, 620);
  assert.equal(p.saldoFinal, 4580);
  // Quedan 800 para 22 días, contando hoy.
  assert.equal(p.alDia.toFixed(2), "36.36");
});

test("si ya se gastó más de lo ingresado no queda margen diario", () => {
  assert.equal(previsionMes([mov("withdraw", 50, 12, 1)], tasas, 100, hoy).alDia, 0);
});

test("el último día del mes ya no suma gasto previsto", () => {
  const p = previsionMes([mov("deposit", 100, 12, 1), mov("withdraw", 31, 12, 5)], tasas, 500, new Date(2026, 11, 31, 9));
  assert.deepEqual([p.restantes, p.gastos, p.saldoFinal, p.alDia], [0, 31, 500, 69]);
});

test("un presupuesto dice cuánto queda al día y si se pasará", () => {
  const p = { presupuesto: 300, card: { id: 1 } };
  const bien = ritmoPresupuesto(p, [mov("withdraw", 80, 12, 2)], hoy);
  assert.deepEqual([bien.alDia, bien.previsto, bien.sePasara], [10, 248, false]);
  const mal = ritmoPresupuesto(p, [mov("withdraw", 100, 12, 2)], hoy);
  assert.deepEqual([mal.previsto, mal.sePasara], [310, true]);
  assert.equal(ritmoPresupuesto(p, [mov("withdraw", 400, 12, 2)], hoy).alDia, 0);
});

test("una meta con fecha dice cuánto ahorrar al mes", () => {
  const m = { amount: "1000", progreso: 40, completed: false };
  assert.equal(planMeta({ ...m, fecha: null }, hoy), null);
  assert.deepEqual(planMeta({ ...m, fecha: "2027-06-10" }, hoy), { falta: 600, meses: 6, alMes: 100, vencida: false });
  // Un día más ya cuenta como otro mes; menos de un mes cuenta como uno.
  assert.equal(planMeta({ ...m, fecha: "2027-06-11" }, hoy)?.meses, 7);
  assert.deepEqual(planMeta({ ...m, fecha: "2026-12-10" }, hoy), { falta: 600, meses: 1, alMes: 600, vencida: false });
  assert.equal(planMeta({ ...m, fecha: "2026-12-09" }, hoy)?.vencida, true);
  assert.equal(planMeta({ ...m, completed: true, fecha: "2027-06-10" }, hoy), null);
});

test("avanzar una meta ingresa solo lo que falta hasta ese avance", () => {
  const m = { amount: "1000", progreso: 20, completed: false, movido: null };
  assert.equal(avanceMeta(m, 50), 300);
  assert.equal(avanceMeta({ ...m, movido: "450.00" }, 50), 50);
  assert.equal(avanceMeta({ ...m, movido: "600.00" }, 50), 0);
});
