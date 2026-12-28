import { test } from "node:test";
import assert from "node:assert/strict";
import { datosTarjeta, describir, marcaDe, NOMBRE_MARCA } from "./tarjeta.ts";

test("reconoce la marca por las primeras cifras", () => {
  const casos: [string, string | null][] = [
    ["4111111111111111", "visa"], ["5555555555554444", "mastercard"], ["2221000000000009", "mastercard"], ["2720990000000007", "mastercard"],
    ["378282246310005", "amex"], ["6011111111111117", "discover"], ["30569309025904", "diners"], ["3530111333300000", "jcb"],
    ["6200000000000005", "unionpay"], ["6759649826438453", "maestro"], ["9205000000000000", "cubana"], ["9225000000000000", "cubana"],
    ["2220990000000000", null], ["2721000000000000", null], ["9100000000000000", null], ["", null],
  ];
  for (const [n, marca] of casos) assert.equal(marcaDe(n), marca, n);
});

test("la reconoce mientras se escribe, sin adelantarse", () => {
  assert.equal(marcaDe("4"), "visa");
  assert.equal(marcaDe("5"), null);
  assert.equal(marcaDe("55"), "mastercard");
});

test("al servidor solo van la marca y las cuatro últimas cifras", () => {
  assert.deepEqual(datosTarjeta("5555 5555 5555 4444"), { number: "4444", marca: "mastercard" });
  assert.deepEqual(datosTarjeta("1234567890"), { number: "7890", marca: null });
});

test("describe la tarjeta con su marca, y sin ella si no se sabe", () => {
  assert.equal(describir({ number: "4444", marca: "visa" }), "Visa terminada en 4444");
  assert.equal(describir({ number: "4111111111111111" }), "Terminada en 1111");
  assert.equal(NOMBRE_MARCA.cubana, "Tarjeta cubana");
});
