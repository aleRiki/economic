"use client";

import { PantallaEmpresa } from "@/components/empresa/pantalla";
import { Panel } from "@/components/panel/ui";
import { importe, type Cifras } from "@/lib/empresa";

const COLUMNAS: [keyof Cifras, string, string][] = [
  ["ventas", "Ventas", ""],
  ["compras", "Compras", "hidden @[45rem]:table-cell"],
  ["gastos", "Gastos", "hidden @[45rem]:table-cell"],
  ["ganancia", "Ganancia", ""],
];

export default function LocalesEmpresa() {
  return (
    <PantallaEmpresa titulo="Locales">
      {({ locales, totales, moneda }) => {
        const celdas = (c: Cifras) => COLUMNAS.map(([k, , ver]) => (
          <td key={k} className={`py-3 pl-3 text-right tabular-nums ${ver} ${k === "ganancia" ? "font-semibold" : ""}`}>{importe(c[k], moneda)}</td>
        ));
        // Primero el que más vende: es el que más pesa en el total.
        const orden = [...locales].sort((a, b) => (b.ventas ?? 0) - (a.ventas ?? 0));
        return (
          <Panel titulo={locales.length === 1 ? "1 local" : `${locales.length} locales`} nota="De más a menos ventas">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-(--linea) text-(--tinta-2)">
                <th scope="col" className="py-2 text-left font-medium">Local</th>
                {COLUMNAS.map(([k, nombre, ver]) => <th key={k} scope="col" className={`py-2 pl-3 text-right font-medium ${ver}`}>{nombre}</th>)}
              </tr></thead>
              <tbody>{orden.map((l) => <tr key={l.id} className="border-b border-(--linea)"><th scope="row" className="py-3 text-left font-medium">{l.nombre}</th>{celdas(l)}</tr>)}</tbody>
              {locales.length > 1 && <tfoot><tr className="font-semibold"><th scope="row" className="py-3 text-left">Total</th>{celdas(totales)}</tr></tfoot>}
            </table>
          </Panel>
        );
      }}
    </PantallaEmpresa>
  );
}
