import { test } from "node:test";
import assert from "node:assert/strict";
import {
  agrupar, aUSD, claveDia, evolucionPatrimonio, gastoPresupuesto, mapaTasas, normalizarMoneda,
  patrimonio, porCategoria, porMoneda, progresoMeta, resumen, serie,
  type Movimiento,
} from "./finanzas.ts";

const tasas = mapaTasas([
  { currency: "USD", rateToUSD: "1.0000" },
  { currency: "EUR", rateToUSD: "1.1000" },
  { currency: "CUP", rateToUSD: "0.0025" },
]);
const mov = (id: number, tipo: "deposit" | "withdraw", amount: string, moneda: string, fecha: string, category = "rent", cardId = 1): Movimiento => ({
  id, transactionType: tipo, category, amount, createAt: fecha, description: "",
  card: { id: cardId, number: "X", account: { id: 1, name: "c", type: moneda } },
});
// Hora local, para que el resultado no dependa de la zona de la máquina.
const local = (a: number, m: number, d: number, h = 12) => new Date(a, m - 1, d, h).toISOString();

test("normaliza los nombres de moneda heredados", () => {
  assert.equal(normalizarMoneda("Euro"), "EUR");
  assert.equal(normalizarMoneda(" usd "), "USD");
});

test("convierte con la tasa y no inventa una cuando falta", () => {
  assert.equal(aUSD("100", "EUR", tasas), 110.00000000000001);
  assert.equal(aUSD("100", "MXN", tasas), null);
});

test("el patrimonio convierte cada moneda y declara las que no tienen tasa", () => {
  const p = patrimonio([
    { type: "USD", balance: "3507.25" }, { type: "EUR", balance: "1644.50" }, { type: "MXN", balance: "900" },
  ], tasas);
  assert.equal(p.total.toFixed(2), "5316.20");
  assert.deepEqual(p.sinTasa, ["MXN"]);
  assert.equal(p.porMoneda.find((m) => m.moneda === "EUR")!.usd.toFixed(2), "1808.95");
  assert.equal(p.porMoneda.reduce((s, m) => s + m.parte, 0).toFixed(6), "1.000000");
});

test("el resumen convierte a USD antes de sumar", () => {
  const r = resumen([
    mov(1, "deposit", "1700", "USD", local(2026, 12, 1)),
    mov(2, "withdraw", "692.75", "USD", local(2026, 12, 1)),
    mov(3, "withdraw", "155.50", "EUR", local(2026, 12, 1)),
    mov(4, "withdraw", "10", "MXN", local(2026, 12, 1)),
  ], tasas);
  assert.equal(r.gastos.toFixed(2), "863.80"); // sumar sin convertir daba 848,25
  assert.equal(r.neto.toFixed(2), "836.20");
  assert.equal(r.sinTasa, 1);
});

test("el neto cuadra al céntimo con los ingresos y gastos que se muestran", () => {
  const r = resumen([
    mov(1, "deposit", "1820", "USD", local(2026, 12, 1)), mov(2, "withdraw", "1152.4227", "EUR", local(2026, 12, 1)),
  ], tasas);
  assert.equal(r.neto.toFixed(2), (Number(r.ingresos.toFixed(2)) - Number(r.gastos.toFixed(2))).toFixed(2));
  assert.equal(r.gastos, 1267.66);
});

test("el día se calcula en hora local, no en UTC", () => {
  assert.equal(claveDia(local(2026, 12, 28, 0)), "2026-12-28");
  assert.equal(claveDia(local(2026, 12, 28, 23)), "2026-12-28");
});

test("la serie incluye los días sin movimientos", () => {
  const s = serie([
    mov(1, "deposit", "10", "USD", local(2026, 12, 1)), mov(2, "withdraw", "4", "USD", local(2026, 12, 3)),
  ], tasas, new Date(2026, 11, 1), new Date(2026, 11, 3));
  assert.deepEqual(s, [
    { clave: "2026-12-01", ingresos: 10, gastos: 0 },
    { clave: "2026-12-02", ingresos: 0, gastos: 0 },
    { clave: "2026-12-03", ingresos: 0, gastos: 4 },
  ]);
});

test("agrupar por semanas conserva los totales", () => {
  const dias = serie([mov(1, "deposit", "10", "USD", local(2026, 12, 1)), mov(2, "deposit", "5", "USD", local(2026, 12, 20))],
    tasas, new Date(2026, 11, 1), new Date(2026, 11, 20));
  const semanas = agrupar(dias, 7);
  assert.equal(semanas.length, 3);
  assert.equal(semanas.reduce((s, x) => s + x.ingresos, 0), 15);
});

test("las categorías salen ordenadas y suman el total", () => {
  const c = porCategoria([
    mov(1, "withdraw", "10", "USD", local(2026, 12, 1), "rent"), mov(2, "withdraw", "20", "EUR", local(2026, 12, 1), "food_groceries"),
    mov(3, "deposit", "99", "USD", local(2026, 12, 1), "salary"),
  ], tasas, "withdraw");
  assert.deepEqual(c.map((x) => x.nombre), ["Supermercado", "Alquiler"]);
  assert.equal(c.reduce((s, x) => s + x.usd, 0).toFixed(2), "32.00");
});

test("por moneda cuenta y separa ingresos de gastos", () => {
  const m = porMoneda([mov(1, "deposit", "10", "EUR", local(2026, 12, 1)), mov(2, "withdraw", "4", "Euro", local(2026, 12, 1))]);
  assert.deepEqual(m, [{ moneda: "EUR", movimientos: 2, ingresos: 10, gastos: 4 }]);
});

test("la evolución termina en el patrimonio actual y deshace los movimientos hacia atrás", () => {
  const e = evolucionPatrimonio(1000, [
    mov(1, "deposit", "300", "USD", local(2026, 12, 1)), mov(2, "withdraw", "100", "USD", local(2026, 12, 3)),
  ], tasas, new Date(2026, 11, 3));
  assert.deepEqual(e, [
    { clave: "2026-12-01", saldo: 1100 }, { clave: "2026-12-02", saldo: 1100 }, { clave: "2026-12-03", saldo: 1000 },
  ]);
  assert.deepEqual(evolucionPatrimonio(1000, [], tasas, new Date()), []);
});

test("el gasto del presupuesto es el del mes y solo el de su tarjeta", () => {
  const g = gastoPresupuesto({ presupuesto: 600, card: { id: 2 } }, [
    mov(1, "withdraw", "120.50", "EUR", local(2026, 12, 2), "rent", 2),
    mov(2, "withdraw", "35", "EUR", local(2026, 12, 3), "rent", 2),
    mov(3, "withdraw", "500", "EUR", local(2026, 11, 3), "rent", 2),
    mov(4, "withdraw", "50", "USD", local(2026, 12, 3), "rent", 1),
    mov(5, "deposit", "70", "EUR", local(2026, 12, 3), "salary", 2),
  ], new Date(2026, 11, 28));
  assert.deepEqual({ ...g, porcentaje: Math.round(g.porcentaje) }, { gastado: 155.5, queda: 444.5, porcentaje: 26 });
});

test("el progreso de la meta sale de la API, no de los ingresos", () => {
  assert.deepEqual(progresoMeta({ amount: "1000.00", progreso: 0, completed: false }), { objetivo: 1000, logrado: 0, porcentaje: 0 });
  assert.deepEqual(progresoMeta({ amount: "1000.00", progreso: 40, completed: false }), { objetivo: 1000, logrado: 400, porcentaje: 40 });
  assert.equal(progresoMeta({ amount: "1000.00", progreso: 40, completed: true }).porcentaje, 100);
});
