"use client";

import Link from "next/link";
import { PantallaEmpresa } from "@/components/empresa/pantalla";
import { VentasPorDia } from "@/components/empresa/ventas-dia";
import { estiloEnlace, Panel } from "@/components/panel/ui";
import { importe, reparto } from "@/lib/empresa";

const COLOR = { ventas: "var(--tinte)", compras: "#b45309", gastos: "var(--gastos)" };

export default function ResumenEmpresa() {
  return (
    <PantallaEmpresa titulo="Resumen">
      {({ totales, moneda, dias, locales }) => (
        <div className="grid gap-4 @[45rem]:grid-cols-5">
          <Panel className="@[45rem]:col-span-2" titulo="De las ventas a la ganancia">
            <ul className="space-y-5">
              {reparto(totales).map((f) => (
                <li key={f.clave}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3"><span>{f.nombre}</span><span className="text-xl font-semibold tabular-nums">{importe(f.valor, moneda)}</span></div>
                  {f.porcentaje !== null && <div className="medidor mt-1.5 h-3" aria-hidden><span className="block h-full rounded-r" style={{ width: `${f.porcentaje}%`, background: COLOR[f.clave] }} /></div>}
                </li>
              ))}
            </ul>
            <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl bg-(--lavado) p-4 text-sm">
              <div><dt className="text-(--tinta-2)">Tickets</dt><dd className="text-lg font-semibold tabular-nums">{totales.tickets === null ? "Sin datos" : totales.tickets.toLocaleString("es-ES", { useGrouping: "always" })}</dd></div>
              <div><dt className="text-(--tinta-2)">Gasto por ticket</dt><dd className="text-lg font-semibold tabular-nums">{importe(totales.tickets && totales.ventas !== null ? totales.ventas / totales.tickets : null, moneda)}</dd></div>
            </dl>
          </Panel>
          <Panel className="@[45rem]:col-span-3" titulo="Ventas de cada día" accion={<Link href="/router/empresa/locales" className={estiloEnlace}>{locales.length === 1 ? "Ver el local" : `Ver los ${locales.length} locales`}</Link>}>
            <VentasPorDia dias={dias} moneda={moneda} />
          </Panel>
        </div>
      )}
    </PantallaEmpresa>
  );
}
