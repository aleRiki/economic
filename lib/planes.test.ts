import { test } from "node:test";
import assert from "node:assert/strict";
import { avanceMeta, cambioMeta, pasosAvance, planMeta, previsionMes, ritmoPresupuesto } from "./planes.ts";
import { progresoMeta, type Movimiento } from "./finanzas.ts";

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

const ahorro = { type: "ahorro" as const, amount: "100.00", progreso: 50, completed: false, movido: "50.00" };

test("una meta de ahorro enseña lo que se ha movido, no el porcentaje de un objetivo nuevo", () => {
  assert.deepEqual(progresoMeta({ ...ahorro, amount: "1000.00" }), { objetivo: 1000, logrado: 50, porcentaje: 5 });
  assert.deepEqual(progresoMeta({ ...ahorro, amount: "1000.00", progreso: 100, completed: true, movido: "100.00" }), { objetivo: 1000, logrado: 100, porcentaje: 10 });
  assert.deepEqual(progresoMeta({ ...ahorro, amount: "40.00" }), { objetivo: 40, logrado: 50, porcentaje: 100 });
  // Casi cumplida no es cumplida.
  assert.equal(progresoMeta({ ...ahorro, movido: "99.90" }).porcentaje, 99);
  assert.equal(planMeta({ ...ahorro, amount: "1000.00", fecha: "2027-02-10" }, hoy)?.alMes, 475);
});

test("editar el objetivo baja el avance guardado y reabre la meta, sin pedir nunca que mueva dinero", () => {
  assert.deepEqual(cambioMeta(ahorro, 100), { amount: 100 });
  assert.deepEqual(cambioMeta(ahorro, 1000), { amount: 1000, progreso: 5 });
  // Subir el avance haría que la API ingresara: al bajar el objetivo no se envía.
  assert.deepEqual(cambioMeta(ahorro, 80), { amount: 80 });
  const hecha = { ...ahorro, progreso: 100, completed: true, movido: "100.00" };
  assert.deepEqual(cambioMeta(hecha, 1000), { amount: 1000, completed: false, progreso: 10 });
  assert.deepEqual(cambioMeta(hecha, 60), { amount: 60 });
  assert.deepEqual(cambioMeta({ ...hecha, progreso: 0 }, 1000), { amount: 1000, completed: false });
  assert.deepEqual(cambioMeta({ ...ahorro, type: "gasto" }, 1000), { amount: 1000, progreso: 5 });
});

test("si el avance guardado se quedó por encima de lo movido, se ajusta antes de avanzar", () => {
  assert.deepEqual(pasosAvance(ahorro, 60), [{ progreso: 60 }]);
  assert.deepEqual(pasosAvance(ahorro, 100), [{ completed: true, progreso: 100 }]);
  assert.deepEqual(pasosAvance({ ...ahorro, amount: "1000.00" }, 20), [{ progreso: 5 }, { progreso: 20 }]);
  assert.deepEqual(pasosAvance({ ...ahorro, amount: "1000.00", progreso: 100, completed: true, movido: "100.00" }, 20), [{ completed: false, progreso: 10 }, { progreso: 20 }]);
});

test("lo ahorrado en metas no cuenta como dinero para gastar", () => {
  const meta = (description: string) => ({ ...mov("deposit", 500, 12, 2), category: "other_income", description });
  const base = [mov("deposit", 1000, 12, 1), mov("withdraw", 120, 12, 5)];
  const sin = previsionMes(base, tasas, 0, hoy);
  assert.deepEqual(previsionMes([...base, meta("Progreso de meta: Viaje"), meta("Meta de ahorro completada: Viaje")], tasas, 0, hoy), sin);
  assert.equal(previsionMes([...base, meta("Regalo")], tasas, 0, hoy).ingresos, 1500);
});
