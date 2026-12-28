import { test } from "node:test";
import assert from "node:assert/strict";
import { responder, SUGERENCIAS, type DatosAsistente } from "./asistente.ts";
import type { Movimiento } from "./finanzas.ts";

process.env.TZ = "America/Havana";
const hoy = new Date(2026, 11, 10, 9);
const usd = { id: 1, name: "Personal", type: "USD", typeAccount: "personal" };
let n = 0;
const mov = (tipo: "deposit" | "withdraw", amount: number, category: string, mes: number, dia: number, description = category): Movimiento =>
  ({ id: ++n, transactionType: tipo, category, amount, createAt: new Date(2026, mes - 1, dia, 23).toISOString(), description, card: { id: 1, number: "1111", account: usd } });

const datos: DatosAsistente = {
  cuentas: [
    { id: 1, name: "Personal", type: "USD", balance: "1000.00", typeAccount: "personal", bank: { id: 1, name: "Banco Norte", address: "" }, createAt: "" },
    { id: 2, name: "Hogar", type: "EUR", balance: "100.00", typeAccount: "familiar", bank: null, createAt: "" },
  ],
  tarjetas: [{ id: 1, number: "1111", marca: "visa", balance: "1000.00", account: usd }],
  movimientos: [
    mov("deposit", 1000, "salary", 12, 1), mov("withdraw", 60, "food_groceries", 12, 10, "Mercado"), mov("withdraw", 140, "rent", 12, 3),
    mov("withdraw", 75, "food_groceries", 11, 15), mov("withdraw", 5, "entertainment", 12, 9),
  ],
  tasas: [{ id: 1, currency: "EUR", rateToUSD: "1.1", updatedAt: "" }],
  metas: [{ id: 1, name: "Viaje a Montevideo", description: null, type: "ahorro", amount: "1000", progreso: 40, completed: false, fecha: "2027-06-10", presupuesto: null, card: { id: 1 }, account: null }],
  presupuestos: [{ id: 1, name: "Casa", description: "", presupuesto: 300, card: { id: 1, number: "1111" } }],
  tareas: [{ id: 1, title: "Pan", description: "", isCompleted: false, type: "", spentAmount: "0", presupuesto: null }, { id: 2, title: "Café", description: "", isCompleted: true, type: "", spentAmount: "0", presupuesto: null }],
  fallos: [],
};
const di = (pregunta: string, d = datos) => {
  const r = responder(pregunta, d, hoy);
  return [r.texto, ...(r.filas ?? []).map((f) => `${f.nombre}: ${f.valor}`)].join("\n").replace(/\u00a0/g, " ");
};
const casos: [string, RegExp][] = [
  ["¿Cuánto dinero tengo?", /1\.110,00 \$[\s\S]*Personal: 1\.000,00 \$[\s\S]*Hogar: 100,00 €/],
  ["saldo de la cuenta hogar", /^Hogar tiene 100,00 €/],
  ["¿Cuánto he gastado este mes?", /205,00 \$.*diciembre[\s\S]*Alquiler: 140,00 \$/],
  ["cuanto gaste en comida", /60,00 \$ en Supermercado este mes, diciembre/],
  ["¿Cuánto gasté en comida el mes pasado?", /75,00 \$ en Supermercado en noviembre/],
  ["gastos de noviembre", /75,00 \$ en noviembre/],
  ["gastos de hoy", /60,00 \$ hoy/],
  ["que gaste ayer", /5,00 \$ ayer/],
  ["¿En qué gasto más?", /Alquiler/],
  ["cuánto he ingresado", /1\.000,00 \$/],
  ["¿Cómo van mis presupuestos?", /Casa: 205,00 \$ de 300,00 \$/],
  ["¿Me paso en casa?", /Casa/],
  ["¿Llego a mi meta?", /Viaje a Montevideo[\s\S]*100,00 \$ al mes/],
  ["como va el viaje a montevideo", /400,00 \$ de 1\.000,00 \$/],
  ["¿Cuánto me quedará a fin de mes?", /679,50 \$/],
  ["cuanto puedo gastar al dia", /36,14 \$ al día/],
  ["últimos movimientos", /Mercado: −60,00 \$/],
  ["a cómo está el euro", /EUR: 1,10 \$/],
  ["qué me falta por comprar", /Pan/],
  ["qué tarjetas tengo", /Personal: Visa terminada en 1111, Banco Norte/],
  ["léeme el panel", /1\.110,00 \$[\s\S]*205,00 \$/],
];
for (const [p, esperado] of casos) test(p, () => assert.match(di(p), esperado));

test("todas las sugerencias tienen respuesta", () => {
  for (const s of SUGERENCIAS) assert.doesNotMatch(di(s), /no sé responder/i, s);
});

test("lo que no entiende lo dice y propone temas, sin inventar", () => {
  assert.match(di("¿quién ganó el mundial de fútbol?"), /no sé responder/i);
  assert.match(di("   "), /no sé responder/i);
});

test("lo ya comprado no sale como pendiente", () => assert.doesNotMatch(di("lista de compras"), /Café/));

test("avisa si faltan datos en vez de darlos por buenos", () => {
  assert.match(di("cuánto he gastado", { ...datos, fallos: ["los movimientos"] }), /no se pudieron leer los movimientos/i);
  const muchos = Array.from({ length: 50 }, (_, i) => mov("withdraw", 1, "rent", 12, 1 + (i % 9)));
  assert.match(di("gastos de noviembre", { ...datos, movimientos: muchos }), /últimos 50 movimientos/);
  assert.match(di("cuánto tengo", { ...datos, tasas: [] }), /Sin tasa de cambio para EUR/);
});

test("sin datos lo dice con claridad", () => {
  const vacio: DatosAsistente = { cuentas: [], tarjetas: [], movimientos: [], tasas: [], metas: [], presupuestos: [], tareas: [], fallos: [] };
  for (const s of SUGERENCIAS) assert.ok(di(s, vacio).length > 10, s);
  assert.match(di("mis metas", vacio), /no tienes metas/i);
});
