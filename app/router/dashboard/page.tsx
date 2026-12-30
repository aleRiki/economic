"use client";

import Link from "next/link";
import { InvitacionNegocio } from "@/components/empresa/invitacion";
import { useDatos } from "@/components/panel/datos";
import { AvisosDatos, Banda, Esqueleto, estiloBoton, estiloEnlace, Medidor, Panel, Vacio } from "@/components/panel/ui";
import { GraficaPatrimonio, RepartoMonedas } from "@/components/panel/graficas";
import { ListaMovimientos } from "@/components/panel/movimientos";
import { claveDia, dinero, evolucionPatrimonio, gastoPresupuesto, patrimonio, progresoMeta, resumen } from "@/lib/finanzas";

export default function Inicio() {
  const { cuentas, movimientos, mapa, presupuestos, metas, monedaDe, monedaMeta, cargando } = useDatos();
  const hoy = new Date();
  const mes = claveDia(hoy).slice(0, 7);
  const p = patrimonio(cuentas, mapa);
  const evolucion = evolucionPatrimonio(p.total, movimientos, mapa, hoy);
  const r = resumen(movimientos.filter((m) => claveDia(m.createAt).startsWith(mes)), mapa);
  const tope = Math.max(r.ingresos, r.gastos) || 1;

  return (
    <>
      <Banda titulo="Inicio" etiqueta="Todo lo que tienes, en dólares" cifra={dinero(p.total)}
        nota={evolucion.length > 1 ? "Evolución calculada con tus movimientos, a la tasa de cambio de hoy." : undefined}>
        {evolucion.length > 1 && <GraficaPatrimonio datos={evolucion} />}
      </Banda>
      <AvisosDatos sinTasa={p.sinTasa} />

      <div className="grid gap-4 @[45rem]:grid-cols-5">
        <Panel className="@[45rem]:col-span-3" titulo={`Este mes, ${hoy.toLocaleDateString("es-ES", { month: "long" })}`}
          accion={<Link href="/router/dashboard/accounts/income" className={estiloBoton.lleno}>Registrar movimiento</Link>}>
          {cargando ? <Esqueleto /> : (
            <div className="space-y-5">
              {([["Ingresos", r.ingresos, "var(--ingresos)"], ["Gastos", r.gastos, "var(--gastos)"]] as const).map(([n, v, c]) => (
                <div key={n}>
                  <div className="flex flex-wrap items-baseline justify-between"><span>{n}</span><span className="text-xl font-semibold">{dinero(v)}</span></div>
                  <div className="medidor mt-1.5 h-3"><span className="block h-full rounded-r" style={{ width: `${(v / tope) * 100}%`, background: c }} /></div>
                </div>
              ))}
              <p className="rounded-xl bg-(--lavado) p-4">
                {r.neto >= 0 ? "Has ingresado " : "Has gastado "}<strong>{dinero(Math.abs(r.neto))}</strong> más de lo que has {r.neto >= 0 ? "gastado" : "ingresado"}.
              </p>
            </div>
          )}
        </Panel>
        <Panel className="@[45rem]:col-span-2" titulo="Reparto por moneda">
          {cargando ? <Esqueleto /> : p.porMoneda.length ? <RepartoMonedas datos={p.porMoneda} />
            : <Vacio titulo="Aún no hay cuentas"><Link className="underline" href="/router/dashboard/sumbank">Crea la primera en Bancos</Link></Vacio>}
        </Panel>
      </div>

      <div className="grid gap-4 @[45rem]:grid-cols-5">
        <Panel className="@[45rem]:col-span-3" titulo="Últimos movimientos" accion={<Link href="/router/dashboard/analyti" className={estiloEnlace}>Ver análisis</Link>}>
          {cargando ? <Esqueleto /> : <ListaMovimientos movimientos={movimientos.slice(0, 6)} />}
        </Panel>
        <Panel className="@[45rem]:col-span-2" titulo="Planes" accion={<Link href="/router/dashboard/planes" className={estiloEnlace}>Ver planes</Link>}>
          {cargando ? <Esqueleto /> : presupuestos.length + metas.length === 0 ? <Vacio titulo="Sin presupuestos ni metas">Créalos en Planes para seguirlos aquí.</Vacio> : (
            <ul className="space-y-5">
              {presupuestos.slice(0, 3).map((x) => {
                const g = gastoPresupuesto(x, movimientos, hoy); const mon = monedaDe(x.card?.id);
                if (mon === null) return <li key={"p" + x.id} className="text-sm"><p className="font-medium">{x.name}</p><p className="text-(--tinta-2)">No se puede leer su tarjeta.</p></li>;
                return <li key={"p" + x.id}><p className="mb-1.5 flex flex-wrap justify-between gap-x-2 text-sm"><span className="font-medium">{x.name}</span><span className="tabular-nums">{dinero(g.gastado, mon)} de {dinero(x.presupuesto, mon)}</span></p>
                  <Medidor nombre={`Gastado de ${x.name}`} porcentaje={g.porcentaje} color={g.queda < 0 ? "var(--gastos)" : "var(--tinte)"} /></li>;
              })}
              {metas.slice(0, 3).map((x) => {
                const g = progresoMeta(x); const mon = monedaMeta(x);
                return <li key={"m" + x.id}><p className="mb-1.5 flex flex-wrap justify-between gap-x-2 text-sm"><span className="font-medium">{x.name}</span><span className="tabular-nums">{dinero(g.logrado, mon)} de {dinero(g.objetivo, mon)}</span></p>
                  <Medidor nombre={`Progreso de ${x.name}`} porcentaje={g.porcentaje} color="var(--ingresos)" /></li>;
              })}
            </ul>
          )}
        </Panel>
      </div>
      <InvitacionNegocio />
    </>
  );
}
