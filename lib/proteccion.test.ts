import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("todas las páginas llevan las cabeceras de seguridad", async () => {
  process.env.NEXT_PUBLIC_API_BASE_URL = "https://api.example.test/api/v1";
  const { default: config } = await import("../next.config.ts");
  const [{ source, headers }] = await config.headers!();
  const h = Object.fromEntries(headers.map(({ key, value }) => [key, value]));
  assert.equal(source, "/:path*");
  assert.equal(config.poweredByHeader, false);
  assert.equal(h["X-Frame-Options"], "DENY");
  assert.equal(h["X-Content-Type-Options"], "nosniff");
  assert.match(h["Strict-Transport-Security"], /max-age=\d{8}/);
  for (const d of ["default-src 'self'", "connect-src 'self' https://api.example.test", "frame-ancestors 'none'", "object-src 'none'"]) assert.ok(h["Content-Security-Policy"].split("; ").includes(d), d);
  assert.doesNotMatch(h["Content-Security-Policy"], /unsafe-eval/);
});

test("el formulario de tarjeta envía lo recortado, nunca el número escrito", () => {
  const pagina = readFileSync(new URL("../app/router/dashboard/accounts/card/page.tsx", import.meta.url), "utf8");
  const envios = pagina.match(/api\("POST"[^)]*\)[^)]*\)/g);
  assert.deepEqual(envios?.map((e) => e.includes("...datosTarjeta(numero)")), [true]);
  assert.doesNotMatch(pagina, /number:/);
});

test("Planes edita y avanza las metas con los cálculos que no mueven dinero de más", () => {
  const pagina = readFileSync(new URL("../app/router/dashboard/planes/page.tsx", import.meta.url), "utf8");
  const envios = pagina.match(/api\("PATCH", `\/metas.*$/gm) ?? [];
  assert.equal(envios.length, 2);
  assert.match(envios[0], /cambioMeta\(m, Number\(f\.objetivo\)\)/);
  assert.match(envios[1], /, paso\)/);
  assert.match(pagina, /const paso of pasosAvance\(m, nuevo\)/);
});

test("las gráficas no se animan si se pide menos movimiento", () => {
  const texto = readFileSync(new URL("../components/panel/graficas.tsx", import.meta.url), "utf8");
  assert.equal(texto.match(/<(Area|Bar|Line) /g)?.length, texto.match(/isAnimationActive=\{!quieta\}/g)?.length);
});
