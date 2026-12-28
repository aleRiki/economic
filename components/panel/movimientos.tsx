import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { dinero, nombreCategoria, type Movimiento } from "@/lib/finanzas";
import { Vacio } from "./ui";

export function ListaMovimientos({ movimientos }: { movimientos: Movimiento[] }) {
  if (!movimientos.length) return <Vacio titulo="Sin movimientos en este periodo">Registra un ingreso o un gasto para verlo aquí.</Vacio>;
  return (
    <ul className="divide-y divide-(--linea)">
      {movimientos.map((m) => {
        const entra = m.transactionType === "deposit";
        const Icono = entra ? ArrowDownLeft : ArrowUpRight;
        return (
          <li key={m.id} className="flex items-center gap-3 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full text-(--tinta)" style={{ background: `color-mix(in oklab, var(${entra ? "--ingresos" : "--gastos"}) 22%, white)` }}><Icono size={16} /></span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{m.description || nombreCategoria(m.category)}</p>
              <p className="truncate text-sm text-(--tinta-2)">{nombreCategoria(m.category)}, {m.card?.account.name ?? "sin cuenta"}</p>
            </div>
            <div className="text-right">
              <p className="font-semibold tabular-nums">{entra ? "+" : "−"}{dinero(Number(m.amount), m.card?.account.type)}</p>
              <p className="text-sm text-(--tinta-2)">{new Date(m.createAt).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
