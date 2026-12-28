import { test } from "node:test";
import assert from "node:assert/strict";
import { avisosDatos } from "./avisos.ts";
import { LIMITE_MOVIMIENTOS } from "./api.ts";

const nada = { fallos: [], sinTasa: [], movimientos: 0, limite: LIMITE_MOVIMIENTOS };

test("sin nada que falte no hay avisos", () => {
  assert.deepEqual(avisosDatos(nada), []);
});

test("los recursos que no cargan salen como error, con sus nombres", () => {
  assert.deepEqual(avisosDatos({ ...nada, fallos: ["las cuentas", "las tasas"] }), [{
    tipo: "error",
    texto: "No se pudieron leer las cuentas, las tasas. Las cifras que dependen de ellos pueden estar incompletas; pulsa «Actualizado» para reintentar.",
  }]);
});

test("las monedas sin tasa se avisan por su nombre", () => {
  assert.deepEqual(avisosDatos({ ...nada, sinTasa: ["MXN", "CUP"] }), [{
    tipo: "atencion", texto: "Sin tasa de cambio para MXN, CUP: esos importes no están sumados en los totales.",
  }]);
});

test("el límite de movimientos se avisa al alcanzar 50, no antes", () => {
  assert.equal(LIMITE_MOVIMIENTOS, 50);
  assert.deepEqual(avisosDatos({ ...nada, movimientos: 49 }), []);
  for (const movimientos of [50, 51]) {
    assert.deepEqual(avisosDatos({ ...nada, movimientos }), [{
      tipo: "atencion", texto: "El servidor entrega solo los últimos 50 movimientos: los anteriores no entran en estas gráficas.",
    }]);
  }
});
