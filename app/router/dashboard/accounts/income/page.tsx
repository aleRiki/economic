"use client";

import Link from "next/link";
import { useState } from "react";
import { useDatos } from "@/components/panel/datos";
import { Banda, Boton, Campo, Esqueleto, Panel, Selector, useEnvio, Vacio } from "@/components/panel/ui";
import { crearMovimiento } from "@/lib/api";
import { CATEGORIAS, dinero, nombreCategoria, type TipoMovimiento } from "@/lib/finanzas";
import { describir } from "@/lib/tarjeta";

export default function NuevoMovimiento() {
  const { tarjetas, cargando } = useDatos();
  const { ocupado, enviar, mensaje } = useEnvio();
  const [tipo, setTipo] = useState<TipoMovimiento>("withdraw");
  const [f, setF] = useState({ tarjeta: "", monto: "", categoria: "", descripcion: "" });
  const poner = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const elegida = tarjetas.find((t) => String(t.id) === f.tarjeta);

  return (
    <>
      <Banda titulo="Registrar movimiento" />
      <Panel className="max-w-xl" titulo="Datos del movimiento" nota="Se guarda con la fecha y hora de este momento.">
        {cargando ? <Esqueleto /> : tarjetas.length === 0 ? <Vacio titulo="Primero necesitas una tarjeta"><Link className="underline" href="/router/dashboard/accounts/card">Añadir tarjeta</Link></Vacio> : (
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            const ok = await enviar(() => crearMovimiento({ transactionType: tipo, category: f.categoria, amount: Number(f.monto), description: f.descripcion.trim() || nombreCategoria(f.categoria), cardId: Number(f.tarjeta) }),
              `${tipo === "deposit" ? "Ingreso registrado" : "Gasto registrado"}. El saldo ya está actualizado.`);
            if (ok) setF({ ...f, monto: "", categoria: "", descripcion: "" });
          }}>
            <fieldset><legend className="text-sm font-medium">Tipo</legend>
              <div className="mt-1 grid grid-cols-2 gap-2">
                {([["withdraw", "Gasto"], ["deposit", "Ingreso"]] as const).map(([v, n]) => (
                  <label key={v} className="cursor-pointer rounded-xl px-4 py-2.5 text-center font-medium ring-1 ring-[#8b95ab] has-checked:bg-(--tinte) has-checked:text-white has-checked:ring-(--tinte) has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--tinte)">
                    <input type="radio" name="tipo" className="sr-only" checked={tipo === v} onChange={() => { setTipo(v); setF({ ...f, categoria: "" }); }} />{n}
                  </label>))}
              </div>
            </fieldset>
            <Selector etiqueta="Tarjeta" required value={f.tarjeta} onChange={poner("tarjeta")} opciones={[["", "Elige una tarjeta"], ...tarjetas.map((t): [number, string] => [t.id, `${t.account.name}, ${describir(t)} (${dinero(Number(t.balance), t.account.type)})`])]} />
            <div className="grid gap-4 @md:grid-cols-2">
              <Campo etiqueta={elegida ? `Importe en ${elegida.account.type}` : "Importe"} type="number" min="0.01" step="0.01" inputMode="decimal" required value={f.monto} onChange={poner("monto")} />
              <Selector etiqueta="Categoría" required value={f.categoria} onChange={poner("categoria")} opciones={[["", "Elige una categoría"], ...Object.entries(CATEGORIAS[tipo])]} />
            </div>
            <Campo etiqueta="Descripción (opcional)" maxLength={120} value={f.descripcion} onChange={poner("descripcion")} />
            {mensaje}
            <Boton ocupado={ocupado}>{tipo === "deposit" ? "Registrar ingreso" : "Registrar gasto"}</Boton>
          </form>
        )}
      </Panel>
    </>
  );
}
