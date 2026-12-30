import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { faltaEnBusqueda, sumarPersona } from "./compartir.ts";

const ana = { id: 1, name: "Ana", email: "ana@example.test" };

test("pide el correo completo y no el propio", () => {
  assert.match(faltaEnBusqueda("ana")!, /completo/);
  assert.match(faltaEnBusqueda("")!, /completo/);
  assert.match(faltaEnBusqueda(" ANA@example.test ", ana.email)!, /tu correo/);
  assert.equal(faltaEnBusqueda("beto@example.test", ana.email), null);
  assert.equal(faltaEnBusqueda("beto@example.test"), null);
});

test("no repite a quien ya estaba en la lista", () => {
  const beto = { ...ana, id: 2, name: "Beto" };
  assert.deepEqual(sumarPersona([ana], beto), [ana, beto]);
  assert.deepEqual(sumarPersona([ana], ana), [ana]);
});

test("el correo buscado no viaja en la dirección", () => {
  const api = readFileSync(new URL("./api.ts", import.meta.url), "utf8");
  assert.match(api, /api<Usuario>\("POST", "\/users\/buscar", \{ email \}\)/);
});
