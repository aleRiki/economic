import { test } from "node:test";
import assert from "node:assert/strict";
import { SECCIONES, seccionDe } from "../components/panel/secciones.ts";

const nombre = (ruta: string) => SECCIONES[seccionDe(ruta)].nombre;

test("cada ruta marca su sección", () => {
  SECCIONES.forEach((s, i) => assert.equal(seccionDe(s.ruta), i, s.ruta));
});

test("una subruta marca la sección que la contiene, no Inicio", () => {
  assert.equal(nombre("/router/dashboard/accounts/card"), "Cuentas");
  assert.equal(nombre("/router/dashboard/compras/historial"), "Compras");
});

test("un prefijo parecido o una ruta desconocida caen en Inicio", () => {
  assert.equal(nombre("/router/dashboard/planeses"), "Inicio");
  assert.equal(nombre("/router/dashboard/otra"), "Inicio");
  assert.equal(nombre("/"), "Inicio");
});
