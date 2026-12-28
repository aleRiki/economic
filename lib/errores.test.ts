import { test } from "node:test";
import assert from "node:assert/strict";
import { traducir } from "./errores.ts";

test("los mensajes técnicos de la API se dicen en español", () => {
  assert.match(traducir("ThrottlerException: Too Many Requests", 429)!, /Demasiados intentos/);
  assert.match(traducir("Email already exists", 400)!, /Ya hay una cuenta con ese correo/);
  assert.match(traducir("Insufficient funds on the card.", 400)!, /saldo suficiente/);
  assert.match(traducir(["amount must not be greater than 99999999.99"], 400)!, /importe es demasiado grande/);
});

test("lo que ya viene en español se deja igual, y sin mensaje no se inventa", () => {
  assert.equal(traducir(["Uno", "Dos"], 400), "Uno. Dos");
  assert.equal(traducir(undefined, 500), undefined);
});
