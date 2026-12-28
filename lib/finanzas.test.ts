import { test } from "node:test";
import assert from "node:assert/strict";
import {
  agrupar, aUSD, claveDia, convertir, dinero, evolucionPatrimonio, gastoPresupuesto, mapaTasas, normalizarMoneda,
  monedasSinTasa, patrimonio, porCategoria, porMoneda, progresoMeta, resumen, serie,
  type Movimiento,
} from "./finanzas.ts";

// Zona fija al oeste de Greenwich: calcular los días en UTC tiene que notarse.
process.env.TZ = "America/Havana";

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
  assert.equal(new Date(2026, 11, 28).getTimezoneOffset(), 300, "la zona fijada no se ha aplicado");
  assert.equal(claveDia("2026-12-28T03:00:00Z"), "2026-12-27");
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

test("las monedas sin tasa se normalizan y no se repiten", () => {
  const de = (moneda: string, id: number) => mov(id, "withdraw", "1", moneda, local(2026, 12, 1));
  assert.deepEqual(monedasSinTasa([de("USD", 1), de("Euro", 2), de(" eur ", 3), de("MXN", 4), de("mxn ", 5), { ...de("GBP", 6), card: null }], tasas), ["MXN"]);
});

test("una tasa cero, negativa o no numérica no cuenta, y el dólar vale 1 aunque no esté guardado", () => {
  const t = mapaTasas([
    { currency: "EUR", rateToUSD: "0" }, { currency: "MXN", rateToUSD: "abc" }, { currency: "CUP", rateToUSD: -1 },
  ]);
  assert.deepEqual(t, { USD: 1 });
  assert.equal(aUSD("5", "EUR", t), null);
  assert.equal(aUSD("5", "usd", t), 5);
});

test("el patrimonio suma las cuentas de una misma moneda", () => {
  const p = patrimonio([
    { type: "USD", balance: "100" }, { type: "EUR", balance: "10" }, { type: "usd", balance: "50.50" }, { type: "Euro", balance: "20" },
  ], tasas);
  assert.equal(p.total.toFixed(2), "183.50");
  assert.deepEqual(p.porMoneda.map((m) => [m.moneda, m.saldo, m.usd.toFixed(2)]), [["USD", 150.5, "150.50"], ["EUR", 30, "33.00"]]);
});

test("la serie suma los movimientos del mismo día", () => {
  const s = serie([
    mov(1, "deposit", "10", "USD", local(2026, 12, 1, 9)), mov(2, "deposit", "5", "USD", local(2026, 12, 1, 23)),
    mov(3, "withdraw", "4", "USD", local(2026, 12, 1, 0)), mov(4, "withdraw", "2", "USD", local(2026, 12, 1, 18)),
  ], tasas, new Date(2026, 11, 1), new Date(2026, 11, 1));
  assert.deepEqual(s, [{ clave: "2026-12-01", ingresos: 15, gastos: 6 }]);
});

test("agrupar suma ingresos y gastos de cada tramo sin tocar la entrada", () => {
  const puntos = [1, 2, 3].map((n) => ({ clave: `2026-12-0${n}`, ingresos: n * 10, gastos: n }));
  assert.deepEqual(agrupar(puntos, 2), [
    { clave: "2026-12-01", ingresos: 30, gastos: 3 }, { clave: "2026-12-03", ingresos: 30, gastos: 3 },
  ]);
  assert.deepEqual(puntos[0], { clave: "2026-12-01", ingresos: 10, gastos: 1 });
});

test("los movimientos de una misma categoría se suman", () => {
  const c = porCategoria([
    mov(1, "withdraw", "10", "USD", local(2026, 12, 1), "rent"), mov(2, "withdraw", "20", "EUR", local(2026, 12, 2), "rent"),
  ], tasas, "withdraw");
  assert.deepEqual(c.map((x) => [x.categoria, x.usd.toFixed(2)]), [["rent", "32.00"]]);
});

test("la evolución usa el neto del día cuando hay varios movimientos", () => {
  const e = evolucionPatrimonio(1000, [
    mov(1, "deposit", "1", "USD", local(2026, 12, 1)),
    mov(2, "deposit", "300", "USD", local(2026, 12, 2, 9)), mov(3, "withdraw", "100", "USD", local(2026, 12, 2, 20)),
    mov(4, "deposit", "50", "USD", local(2026, 12, 2, 21)),
  ], tasas, new Date(2026, 11, 2));
  assert.deepEqual(e, [{ clave: "2026-12-01", saldo: 750 }, { clave: "2026-12-02", saldo: 1000 }]);
});

test("convertir entre monedas exige las dos tasas", () => {
  const t = { USD: 1, EUR: 1.1 };
  assert.equal(convertir(110, "USD", "EUR", t)?.toFixed(2), "100.00");
  assert.equal(convertir(110, "USD", "MXN", t), null);
  assert.equal(convertir(110, "MXN", "USD", t), null);
});

test("un importe de moneda desconocida se escribe sin símbolo", () => {
  assert.equal(dinero(1234.5, null), "1.234,50");
});

test("solo los dólares llevan el símbolo $", () => {
  const de = (m: string) => dinero(1234.5, m).replace(/\u00a0/g, " ");
  assert.deepEqual(["USD", "EUR", "CUP", "MXN", "UYU"].map(de), ["1.234,50 $", "1.234,50 €", "1.234,50 CUP", "1.234,50 MXN", "1.234,50 UYU"]);
});
