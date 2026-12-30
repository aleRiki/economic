import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { importe, moverMes, nombreMes, reparto, avisosEmpresa } from "./empresa.ts";

const total = { ventas: 1000, tickets: 10, compras: 300, gastos: 200, ganancia: 500 };

test("cambia de mes también al cruzar el año", () => {
  assert.equal(moverMes("2026-12", 1), "2027-01");
  assert.equal(moverMes("2026-01", -1), "2025-12");
  assert.equal(nombreMes("2026-11"), "noviembre de 2026");
});

test("lo que no llegó se escribe «Sin datos», nunca 0", () => {
  assert.equal(importe(null, "UYU"), "Sin datos");
  assert.match(importe(0, "UYU"), /^0/);
  assert.match(importe(-1500, "UYU"), /-1\.500/);
});

test("el reparto compara con las ventas y no divide entre cero", () => {
  assert.deepEqual(reparto(total).map((x) => [x.clave, x.porcentaje]), [["ventas", 100], ["compras", 30], ["gastos", 20]]);
  assert.deepEqual(reparto({ ...total, ventas: 0 }).map((x) => x.porcentaje), [0, 100, 67]);
  assert.deepEqual(reparto({ ...total, compras: null }).map((x) => x.porcentaje), [100, null, 20]);
  assert.deepEqual(reparto({ ventas: 0, tickets: 0, compras: 0, gastos: 0, ganancia: 0 }).map((x) => x.porcentaje), [0, 0, 0]);
});

test("avisa de cada cosa que falta en los totales", () => {
  const datos = { sinVentas: ["Bar Nuevo"], otrasMonedas: ["USD"], locales: [{ nombre: "Bar Uno", faltan: ["costos"] }, { nombre: "Bar Dos", faltan: ["saldos"] }] };
  const avisos = avisosEmpresa(datos);
  assert.equal(avisos.length, 3);
  assert.match(avisos[0], /Bar Nuevo/);
  assert.match(avisos[1], /Bar Uno/);
  assert.doesNotMatch(avisos[1], /Bar Dos/);
  assert.match(avisos[2], /USD/);
  assert.deepEqual(avisosEmpresa({ sinVentas: [], otrasMonedas: [], locales: [] }), []);
});

test("la web no conoce la dirección ni la clave del almacén", () => {
  let vistos = 0;
  for (const carpeta of ["app", "components", "lib"])
    for (const f of readdirSync(new URL(`../${carpeta}/`, import.meta.url), { recursive: true, encoding: "utf8" })) {
      if (!/\.tsx?$/.test(f) || f.endsWith(".test.ts")) continue;
      vistos++;
      const texto = readFileSync(new URL(`../${carpeta}/${f.replaceAll("\\", "/")}`, import.meta.url), "utf8");
      assert.doesNotMatch(texto, /STARBOARD_|ECONOMIC_KEY|almacen\/v1|identidad\/v1/, f);
    }
  assert.ok(vistos > 20);
});

test("Personal no depende de Empresa: su fallo no llega a los avisos del panel", () => {
  const datos = readFileSync(new URL("../components/panel/datos.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(datos, /empresa/i);
  const api = readFileSync(new URL("./api.ts", import.meta.url), "utf8");
  assert.doesNotMatch(api.slice(api.indexOf("export const leer = {"), api.indexOf("};", api.indexOf("export const leer = {"))), /empresa/i);
});
