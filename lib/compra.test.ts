import { test } from "node:test";
import assert from "node:assert/strict";
import { leerRegistro, olvidarComprados, pagarCompra, PENDIENTE_DE_MARCAR, type Almacen, type Compra, type Dependencias } from "./compra.ts";
import type { Movimiento } from "./finanzas.ts";

function memoria(): Almacen {
  const datos = new Map<string, string>();
  return {
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => void datos.set(k, v),
    removeItem: (k) => void datos.delete(k),
  };
}

const conEstado = (status?: number) => Object.assign(new Error("fallo " + (status ?? "de red")), { status });
const movimiento = (id: number, extra: Partial<Movimiento> = {}): Movimiento => ({
  id, transactionType: "withdraw", category: "food_groceries", amount: "12.50", createAt: "2026-12-28T12:00:00Z", description: "Pan",
  card: { id: 3, number: "X", account: { id: 1, name: "c", type: "USD" } }, ...extra,
});

/** Servidor de mentira: los fallos se programan y cada uno se consume una vez. */
function servidor() {
  const s = {
    movimientos: [movimiento(1)] as Movimiento[], cobros: 0, marcados: [] as number[],
    falloCrear: null as { error: Error; guarda: boolean } | null,
    falloMarcar: false, falloLeer: false,
  };
  const deps = (almacen: Almacen | null): Dependencias => ({
    almacen,
    leerMovimientos: async () => { if (s.falloLeer) throw conEstado(); return [...s.movimientos]; },
    crearMovimiento: async (d) => {
      const fallo = s.falloCrear;
      s.falloCrear = null;
      if (fallo && !fallo.guarda) throw fallo.error;
      s.cobros++;
      s.movimientos.unshift(movimiento(100 + s.cobros, {
        amount: d.amount.toFixed(2), description: d.description, card: movimiento(0).card && { ...movimiento(0).card!, id: d.cardId },
      }));
      if (fallo) throw fallo.error;
    },
    marcarArticulo: async (_id, monto) => {
      if (s.falloMarcar) { s.falloMarcar = false; throw conEstado(500); }
      s.marcados.push(monto);
    },
  });
  return { s, deps };
}

const pan: Compra = { id: 7, titulo: "Pan", cardId: 3, monto: 12.5, categoria: "food_groceries" };

test("flujo normal: cobra una vez, marca el artículo y lo recuerda hasta verlo comprado", async () => {
  const { s, deps } = servidor();
  const almacen = memoria();
  await pagarCompra(deps(almacen), pan);
  assert.equal(s.cobros, 1);
  assert.deepEqual(s.marcados, [12.5]);
  assert.equal(leerRegistro(almacen, pan.id)?.estado, "marcado");
  olvidarComprados(almacen, [8]);
  assert.equal(leerRegistro(almacen, pan.id)?.estado, "marcado");
  olvidarComprados(almacen, [pan.id]);
  assert.equal(leerRegistro(almacen, pan.id), null);
});

test("si la lista no se recarga tras pagar, volver a pulsar no cobra ni marca otra vez", async () => {
  const { s, deps } = servidor();
  const almacen = memoria();
  await pagarCompra(deps(almacen), pan);
  await pagarCompra(deps(almacen), { ...pan, monto: 99 });
  assert.equal(s.cobros, 1);
  assert.deepEqual(s.marcados, [12.5]);
});

test("cada gasto lleva el número de su artículo", async () => {
  const { s, deps } = servidor();
  await pagarCompra(deps(memoria()), pan);
  assert.equal(s.movimientos[0].description, "Pan (compra n.º 7)");
});

test("otro gasto idéntico no se toma por el perdido", async () => {
  const { s, deps } = servidor();
  const almacen = memoria();
  s.falloCrear = { error: conEstado(), guarda: false };
  await assert.rejects(pagarCompra(deps(almacen), pan));
  await pagarCompra(deps(almacen), { ...pan, id: 8 });
  s.movimientos.unshift(movimiento(500));
  await pagarCompra(deps(almacen), pan);
  assert.equal(s.cobros, 2);
});

test("dos artículos a la vez se cobran los dos", async () => {
  const { s, deps } = servidor();
  const d = deps(memoria());
  await Promise.all([pagarCompra(d, pan), pagarCompra(d, { ...pan, id: 8 })]);
  assert.equal(s.cobros, 2);
  assert.equal(s.marcados.length, 2);
});

test("lo cobrado desde otro navegador no se cobra otra vez", async () => {
  const { s, deps } = servidor();
  s.falloMarcar = true;
  await assert.rejects(pagarCompra(deps(memoria()), pan));
  await pagarCompra(deps(memoria()), { ...pan, monto: 99 });
  assert.equal(s.cobros, 1);
  assert.deepEqual(s.marcados, [12.5]);
});

test("si falla el marcado, reintentar tras recargar no cobra otra vez", async () => {
  const { s, deps } = servidor();
  const almacen = memoria();
  s.falloMarcar = true;
  await assert.rejects(pagarCompra(deps(almacen), pan), { message: PENDIENTE_DE_MARCAR });
  assert.equal(leerRegistro(almacen, pan.id)?.estado, "cobrado");
  await pagarCompra(deps(almacen), { ...pan });
  assert.equal(s.cobros, 1);
  assert.deepEqual(s.marcados, [12.5]);
});

test("con el gasto cobrado, otro importe en el formulario no cambia lo que se marca", async () => {
  const { s, deps } = servidor();
  const almacen = memoria();
  s.falloMarcar = true;
  await assert.rejects(pagarCompra(deps(almacen), pan));
  await pagarCompra(deps(almacen), { ...pan, monto: 99, categoria: "shopping" });
  assert.equal(s.cobros, 1);
  assert.deepEqual(s.marcados, [12.5]);
});

test("con el gasto cobrado no depende de volver a ver el movimiento", async () => {
  const { s, deps } = servidor();
  const almacen = memoria();
  s.falloMarcar = true;
  await assert.rejects(pagarCompra(deps(almacen), pan));
  s.movimientos = [];
  s.falloLeer = true;
  await pagarCompra(deps(almacen), pan);
  assert.equal(s.cobros, 1);
  assert.deepEqual(s.marcados, [12.5]);
});

for (const [caso, status] of [["sin red", undefined], ["con un 500", 500]] as const) {
  test(`respuesta perdida ${caso} con el gasto guardado: no cobra otra vez`, async () => {
    const { s, deps } = servidor();
    const almacen = memoria();
    s.falloCrear = { error: conEstado(status), guarda: true };
    await assert.rejects(pagarCompra(deps(almacen), pan), { message: conEstado(status).message });
    await pagarCompra(deps(almacen), { ...pan, monto: 99 });
    assert.equal(s.cobros, 1);
    assert.deepEqual(s.marcados, [12.5]);
  });

  test(`respuesta perdida ${caso} sin el gasto guardado: cobra una sola vez`, async () => {
    const { s, deps } = servidor();
    const almacen = memoria();
    s.falloCrear = { error: conEstado(status), guarda: false };
    await assert.rejects(pagarCompra(deps(almacen), pan));
    await pagarCompra(deps(almacen), pan);
    assert.equal(s.cobros, 1);
    assert.deepEqual(s.marcados, [12.5]);
  });
}

test("solo un gasto con el número del artículo cuenta como ya cobrado", async () => {
  const suyo = { description: "Pan (compra n.º 7)" };
  const casos: [Partial<Movimiento>, number][] = [[suyo, 0], [{ description: "Pan (compra n.º 77)" }, 1], [{ description: "Pan" }, 1], [{ ...suyo, transactionType: "deposit" }, 1]];
  for (const [extra, cobros] of casos) {
    const { s, deps } = servidor();
    s.movimientos.unshift(movimiento(50, extra));
    await pagarCompra(deps(memoria()), pan);
    assert.equal(s.cobros, cobros, JSON.stringify(extra));
  }
});

test("si no se pueden leer los movimientos, no cobra", async () => {
  const { s, deps } = servidor();
  const almacen = memoria();
  s.falloLeer = true;
  await assert.rejects(pagarCompra(deps(almacen), pan));
  assert.equal(s.cobros, 0);
  assert.equal(leerRegistro(almacen, pan.id), null);

  s.falloLeer = false;
  s.falloCrear = { error: conEstado(), guarda: true };
  await assert.rejects(pagarCompra(deps(almacen), pan));
  s.falloLeer = true;
  await assert.rejects(pagarCompra(deps(almacen), pan));
  assert.equal(s.cobros, 1);
});

for (const status of [400, 401, 403]) {
  test(`un rechazo ${status} no deja registro y permite corregir y cobrar`, async () => {
    const { s, deps } = servidor();
    const almacen = memoria();
    s.falloCrear = { error: conEstado(status), guarda: false };
    await assert.rejects(pagarCompra(deps(almacen), { ...pan, monto: 500 }));
    assert.equal(leerRegistro(almacen, pan.id), null);
    await pagarCompra(deps(almacen), pan);
    assert.equal(s.cobros, 1);
    assert.deepEqual(s.marcados, [12.5]);
  });
}

test("dos envíos simultáneos del mismo artículo cobran una sola vez", async () => {
  const { s, deps } = servidor();
  const d = deps(memoria());
  await Promise.all([pagarCompra(d, pan), pagarCompra(d, pan)]);
  assert.equal(s.cobros, 1);
  assert.deepEqual(s.marcados, [12.5]);
});

test("un registro corrupto se ignora sin romper", async () => {
  for (const basura of ["{", "null", "7", '{"estado":"cobrado"}', '{"estado":"otro","monto":1,"categoria":"x","cardId":1}']) {
    const { s, deps } = servidor();
    const almacen = memoria();
    almacen.setItem("compra:7", basura);
    assert.equal(leerRegistro(almacen, pan.id), null, basura);
    await pagarCompra(deps(almacen), pan);
    assert.equal(s.cobros, 1);
  }
});

test("sin almacén disponible no se rompe y sigue sin cobrar dos veces en la sesión", async () => {
  const roto: Almacen = {
    getItem: () => { throw new Error("SecurityError"); },
    setItem: () => { throw new Error("QuotaExceededError"); },
    removeItem: () => { throw new Error("SecurityError"); },
  };
  for (const [id, almacen] of [[31, null], [32, roto]] as const) {
    const { s, deps } = servidor();
    assert.equal(leerRegistro(almacen, id), null);
    s.falloMarcar = true;
    await assert.rejects(pagarCompra(deps(almacen), { ...pan, id }), { message: PENDIENTE_DE_MARCAR });
    await pagarCompra(deps(almacen), { ...pan, id });
    assert.equal(s.cobros, 1);
    assert.equal(leerRegistro(almacen, id)?.estado, "marcado");
    olvidarComprados(almacen, [id]);
    assert.equal(leerRegistro(almacen, id), null);
  }
});
