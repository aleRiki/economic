import { test } from "node:test";
import assert from "node:assert/strict";
import { responder, SUGERENCIAS, type DatosAsistente } from "./asistente.ts";
import { CATEGORIAS, type Movimiento } from "./finanzas.ts";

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
  ["¿En qué gasto más?", /Alquiler: 140,00 \$[\s\S]*Supermercado: 60,00 \$/],
  ["cuánto he ingresado", /1\.000,00 \$/],
  ["¿Cómo van mis presupuestos?", /Casa: 205,00 \$ de 300,00 \$/],
  ["¿Me paso en casa?", /Casa: 205,00 \$ de 300,00 \$\. A este ritmo llegarás a 635,50 \$/],
  ["¿Llego a mi meta?", /Viaje a Montevideo[\s\S]*100,00 \$ al mes/],
  ["como va el viaje a montevideo", /400,00 \$ de 1\.000,00 \$/],
  ["¿Cuánto me quedará a fin de mes?", /679,50 \$/],
  ["cuanto puedo gastar al dia", /36,14 \$ al día/],
  ["últimos movimientos", /Mercado: −60,00 \$/],
  ["a cómo está el euro", /EUR: 1,10 \$/],
  ["qué me falta por comprar", /Pan/],
  ["qué tarjetas tengo", /Personal: Visa terminada en 1111, Banco Norte/],
  ["cuanto gaste anteayer", /nada el 8 de diciembre/],
  ["cuanto gaste el 3 de diciembre", /140,00 \$ el 3 de diciembre/],
  ["cuanto gaste este año", /280,00 \$ en 2026/],
  ["cuanto gaste el año pasado", /nada en 2025/],
  ["gastos de diciembre de 2025", /nada en diciembre de 2025/],
  ["gastos de noviembre del año pasado", /nada en noviembre de 2025/],
  ["gastos entre noviembre y diciembre", /280,00 \$ de noviembre a diciembre/],
  ["gastos de los últimos 2 días", /65,00 \$ en los últimos 2 días/],
  ["cuanto gasté la última semana", /65,00 \$ en los últimos 7 días/],
  ["cuanto gaste el último mes", /280,00 \$ en los últimos 30 días/],
  ["cuanto gaste la semana pasada", /140,00 \$ la semana pasada/],
  ["cuanto gaste en 2025", /nada en 2025/],
  ["gastos del 1 al 5 de diciembre", /140,00 \$ del 1 al 5 de diciembre/],
  ["gastos de ayer y hoy", /65,00 \$ entre ayer y hoy/],
  ...["antes de noviembre", "a partir de noviembre", "después de octubre", "excepto en noviembre", "desde ayer", "hasta ayer", "el mes que viene", "anoche"].map((x): [string, RegExp] => [`cuanto gaste ${x}`, /no entiendo ese periodo/i]),
  ["cuanto gaste en comida y alquiler", /200,00 \$ en Alquiler y Supermercado/],
  ...["gastos de diciembre y noviembre", "cuánto gasté en diciembre y en noviembre", "gastos de noviembre y diciembre"].map((x): [string, RegExp] => [x, /280,00 \$ de noviembre a diciembre/]),
  ...["gastos de diciembre comparado a noviembre", "gastos de septiembre y noviembre", "gastos de noviembre de 2025 a marzo de 2026"].map((x): [string, RegExp] => [x, /no entiendo ese periodo/i]),
  ["cuanto gaste en comida y ropa", /No reconozco «ropa» como categoría, así que no la incluyo.*en Supermercado/],
  ["cuanto gaste en ropa y en comida", /No reconozco «ropa» como categoría, así que no la incluyo.*en Supermercado/],
  ["cuanto gaste durante noviembre", /^Has gastado 75,00 \$ en noviembre/],
  ["cuanto gaste exactamente este mes", /^Has gastado/],
  ["cuanto gaste por ropa", /No reconozco «ropa»/],
  ["cuanto gaste ropa este mes", /No reconozco «ropa»/],
  ["cuanto gaste el trimestre pasado", /no entiendo ese periodo/i],
  ["cuanto gaste desde el lunes", /no entiendo ese periodo/i],
  ["cuanto gaste el día 5", /no entiendo ese periodo/i],
  ["¿Cuánto gasté en restaurantes?", /No reconozco «restaurantes».*205,00 \$/],
  ["cuanto gaste con la tarjeta banco", /No reconozco «tarjeta banco».*205,00 \$/],
  ["cuanto he gastado en total", /^Has gastado 205,00 \$/],
  ["cuanto he gastado en dinero este mes", /^Has gastado 205,00 \$/],
  // Dejar algo fuera
  ...["gastos sin alquiler", "gastos sin contar el alquiler", "gastos de diciembre excluyendo alquiler", "cuánto gasté aparte del alquiler", "gastos excepto alquiler", "gastos menos el alquiler", "gastos que no sean alquiler", "gastos fuera del alquiler", "qué gastos tengo que no son de alquiler"].map((x): [string, RegExp] => [x, /^Has gastado 65,00 \$ sin contar Alquiler/]),
  ["aparte del alquiler, ¿cuánto gasté en comida?", /^Has gastado 60,00 \$ en Supermercado sin contar Alquiler/],
  ["gastos sin alquiler en noviembre", /75,00 \$ sin contar Alquiler en noviembre/],
  ["gastos sin alquiler ni ropa", /No reconozco «ropa».*65,00 \$ sin contar Alquiler/],
  ["gastos sin ropa", /no entiendo qué quieres dejar fuera/i],
  ["gastos sin contar noviembre", /no entiendo ese periodo/i],
  ["gastos sin alquiler excepto en noviembre", /no entiendo qué quieres dejar fuera/i],
  ["¿en qué gasto menos este mes?", /^Has gastado 205,00 \$/],
  // Dos periodos: o se suman o se dice que no se entienden, nunca solo uno
  ...["gastos de este mes y el pasado", "gastos del mes pasado y este", "gastos de este mes y el mes anterior", "gastos de noviembre y este mes", "gastos de noviembre, diciembre", "gastos de noviembre y también diciembre", "gastos entre diciembre y noviembre"].map((x): [string, RegExp] => [x, /280,00 \$ de noviembre a diciembre/]),
  ...["de octubre y este mes", "de este año y el año pasado", "de 2025 y este año", "de ayer y anteayer", "de hoy y la semana pasada", "de esta semana y la pasada", "del 3 y el 10 de diciembre", "del 1 al 5 de diciembre y en noviembre", "de ayer y de noviembre", "de este mes comparado con el mes pasado", "de cada mes", "en 2026 y noviembre", "de este año y noviembre"].map((x): [string, RegExp] => [`gastos ${x}`, /no entiendo ese periodo/i]),
  ["gastos entre septiembre y noviembre", /75,00 \$ de septiembre a noviembre/],
  ["gastos de noviembre de 2026 a diciembre", /280,00 \$ de noviembre a diciembre/],
  ["gastos de este mes de diciembre", /^Has gastado 205,00 \$/],
  ["gastos del diciembre pasado", /nada en diciembre de 2025/],
  ["gastos del pasado noviembre", /^Has gastado 75,00 \$ en noviembre/],
  // Avisos solo cuando algo parece una categoría
  ...["comida y pago de deudas", "pago de deudas y comida", "comida y gracias", "comida y dime cuanto", "comida y como voy", "comida y el recibo de la luz", "comida, por favor", "comida, solo este mes"].map((x): [string, RegExp] => [`cuanto gaste en ${x}`, /^Has gastado 60,00 \$ en .*Supermercado/]),
  ["dime mis gastos porfa", /^Has gastado 205,00 \$/],
  ...["comida y también ropa", "comida más ropa", "ropa, comida", "comida o ropa"].map((x): [string, RegExp] => [`cuanto gaste en ${x}`, /No reconozco «ropa» como categoría, así que no la incluyo.*60,00 \$/]),
  // Una coma o un «y» no convierten una pregunta normal en dos periodos
  ...["este año, cuánto he gastado", "en 2026, ¿cuánto gasté?", "este año, en qué gasto más", "cuánto gasté este año y en qué", "cuánto gasté en el año 2026"].map((x): [string, RegExp] => [x, /^Has gastado 280,00 \$ en 2026/]),
  ["cuánto gasté en el año 2025", /nada en 2025/],
  ...["cuánto gasté en cada categoría", "cuánto he gastado en cada cosa este mes"].map((x): [string, RegExp] => [x, /^Has gastado 205,00 \$[\s\S]*Alquiler: 140,00 \$/]),
  ["dime cada gasto de noviembre", /^Has gastado 75,00 \$ en noviembre/],
  ...["gastos de noviembre, y diciembre", "gastos de este mes, y el pasado", "gastos de este mes, y el mes pasado", "gastos de este y el mes pasado", "gastos del mes pasado y este mes"].map((x): [string, RegExp] => [x, /280,00 \$ de noviembre a diciembre/]),
  ...["este mes comparado con el pasado", "este mes y el año pasado", "el año pasado y este", "la semana pasada y esta", "hoy y del mes", "el mes pasado y este año", "este mes respecto a noviembre", "octubre, noviembre y diciembre", "más, este mes o el pasado"].map((x): [string, RegExp] => [`cuánto gasté ${x}`, /no entiendo ese periodo/i]),
  ...["gasté menos comida este mes", "cuánto menos comida gasté"].map((x): [string, RegExp] => [x, /^Has gastado 60,00 \$ en Supermercado este mes/]),
  ...["sin contar el alquiler, gastos en comida", "gastos sin alquiler en comida", "sin alquiler en comida cuánto gasté"].map((x): [string, RegExp] => [x, /^Has gastado 60,00 \$ en Supermercado sin contar Alquiler/]),
  ...["gastos sin alquiler y sin comida", "gastos sin alquiler, comida", "gastos sin contar en alquiler y en comida"].map((x): [string, RegExp] => [x, /^Has gastado 5,00 \$ sin contar Alquiler y Supermercado/]),
  ...["sabes", "la verdad", "si puedes"].map((x): [string, RegExp] => [`cuánto gasté en comida, ${x}`, /^Has gastado 60,00 \$ en Supermercado este mes/]),
  ...["sin ropa, cuánto gasté en comida", "aparte de la ropa, cuánto gasté en comida", "sin contar el regalo, cuánto pagué de alquiler", "sin contar el regalo, en comida"].map((x): [string, RegExp] => [x, /^No entiendo qué quieres dejar fuera/]),
  ["sin contar hoy, cuánto gasté en comida", /no entiendo ese periodo/i],
  ...["sin rodeos, cuánto gasté en comida", "cuánto gasté en comida sin más", "cuánto gasté en comida sin darme cuenta", "bueno, en comida cuánto gasté", "cuánto pagué, comida", "gastos en comida, dímelo", "gastos en comida, porfis"].map((x): [string, RegExp] => [x, /^Has gastado 60,00 \$ en Supermercado este mes/]),
  ["¿Cuánto puedo gastar en comida?", /para todos tus gastos.*36,14 \$ al día/],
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
  for (const s of SUGERENCIAS) assert.doesNotMatch(di(s, vacio), /no sé responder|NaN|undefined/i, s);
  assert.match(di("mis metas", vacio), /no tienes metas/i);
});

test("una meta o un presupuesto que se llama como una categoría no desvía las preguntas de gasto", () => {
  const d = { ...datos, metas: [{ ...datos.metas[0], name: "Comida" }] };
  assert.match(di("¿Cuánto gasté en comida?", d), /60,00 \$ en Supermercado/);
  assert.match(di("¿cómo va comida?", d), /Así va esta meta/);
});

test("si no se pudo leer algo, no dice que no exista", () => {
  for (const [q, fallo] of [["cuánto tengo", "las cuentas"], ["mis metas", "las metas"], ["mis presupuestos", "los presupuestos"], ["mis tarjetas", "las tarjetas"], ["últimos movimientos", "los movimientos"], ["cuánto gasté", "los movimientos"]]) {
    const r = di(q, { ...datos, cuentas: [], metas: [], presupuestos: [], tarjetas: [], movimientos: [], fallos: [fallo] });
    assert.match(r, /no se pudieron leer/i, q);
    assert.doesNotMatch(r, /todavía no tienes|no has gastado/i, q);
  }
});

test("un mes sin año que aún no ha llegado es el del año anterior", () => {
  const enero = new Date(2027, 0, 5, 9);
  assert.match(responder("gastos de diciembre", datos, enero).texto, /205,00/);
});

test("avisa de datos cortados solo si el periodo llega antes del primer movimiento", () => {
  const muchos = Array.from({ length: 50 }, (_, i) => mov("withdraw", 1, "rent", 12, 1 + (i % 9)));
  assert.doesNotMatch(di("gastos de ayer", { ...datos, movimientos: muchos }), /últimos 50 movimientos/);
});

test("una meta vencida y un presupuesto pasado lo dicen", () => {
  assert.match(di("mis metas", { ...datos, metas: [{ ...datos.metas[0], fecha: "2026-11-01" }] }), /La fecha ya pasó y faltan 600,00 \$/);
  assert.match(di("mis presupuestos", { ...datos, presupuestos: [{ ...datos.presupuestos[0], presupuesto: 100 }] }), /Te has pasado 105,00 \$/);
});

test("reconoce por su nombre todas las categorías que enseña la web", () => {
  for (const [tipo, verbo] of [["withdraw", "gasté"], ["deposit", "ingresé"]] as const) {
    for (const nombre of Object.values(CATEGORIAS[tipo])) {
      assert.doesNotMatch(di(`cuánto ${verbo} en ${nombre}`), /No reconozco/, nombre);
      assert.ok(di(`cuánto ${verbo} en ${nombre}`).includes(`en ${nombre}`), nombre);
    }
  }
});

test("si no se puede leer la tarjeta, no inventa la moneda ni el gasto", () => {
  const d = { ...datos, tarjetas: [] };
  assert.match(di("mis presupuestos", d), /Casa: Límite de 300,00\. No se puede leer su tarjeta/);
  assert.match(di("mis metas", d), /400,00 de 1\.000,00/);
  assert.doesNotMatch(di("mis metas", d) + di("mis presupuestos", d), /\$/);
});

test("una meta de gasto usa la moneda de la tarjeta de su presupuesto", () => {
  const eur = { id: 2, number: "2222", balance: "1", account: { id: 2, name: "Hogar", type: "EUR", typeAccount: "familiar" } };
  const d = { ...datos, tarjetas: [...datos.tarjetas, eur], presupuestos: [{ ...datos.presupuestos[0], card: { id: 2, number: "2222" } }],
    metas: [{ ...datos.metas[0], type: "gasto" as const, card: null, presupuesto: { id: 1, name: "Casa" } }] };
  assert.match(di("mis metas", d), /400,00 € de 1\.000,00 €/);
});

test("dice cuántos presupuestos no ha podido leer", () => {
  const d = { ...datos, presupuestos: [...datos.presupuestos, { ...datos.presupuestos[0], id: 2, name: "Otro", card: { id: 9, number: "9" } }] };
  assert.match(di("léeme el panel", d), /Presupuestos dentro del límite: 1 de 1, y 1 sin datos/);
  assert.match(di("léeme el panel", { ...datos, tarjetas: [] }), /Presupuestos sin datos: 1/);
});
