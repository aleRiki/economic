"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { useDatos } from "@/components/panel/datos";
import { AvisosDatos, Banda, Boton, Campo, Confirmar, Esqueleto, Panel, Selector, useEnvio, Vacio } from "@/components/panel/ui";
import { api, type Tasa } from "@/lib/api";
import { convertir, dinero } from "@/lib/finanzas";

const numero = (n: number) => n.toLocaleString("es-ES", { maximumFractionDigits: 4 });

export default function Tasas() {
  const { tasas, mapa, perfil, cargando, recargar } = useDatos();
  const admin = perfil?.role === "admin";
  const { ocupado, enviar, mensaje } = useEnvio();
  const [nueva, setNueva] = useState({ moneda: "", tasa: "" });
  const [edita, setEdita] = useState<{ id: number; valor: string } | null>(null);
  const [borrar, setBorrar] = useState<Tasa | null>(null);
  const [c, setC] = useState({ monto: "100", de: "EUR", a: "USD" });
  const monedas = Object.keys(mapa);
  const de = c.de in mapa ? c.de : "USD";
  const a = c.a in mapa ? c.a : "USD";
  const resultado = convertir(c.monto, de, a, mapa);

  return (
    <>
      <Banda titulo="Tasas de cambio" etiqueta={`${dinero(Number(c.monto) || 0, de)} son`} cifra={resultado === null ? "Sin tasa" : dinero(resultado, a)}>
        <div className="mt-5 grid max-w-xl gap-3 rounded-2xl bg-white p-4 text-(--tinta) @md:grid-cols-3">
          <Campo etiqueta="Importe" type="number" min="0" step="any" value={c.monto} onChange={(e) => setC({ ...c, monto: e.target.value })} />
          <Selector etiqueta="De" value={de} onChange={(e) => setC({ ...c, de: e.target.value })} opciones={monedas.map((m) => [m, m])} />
          <Selector etiqueta="A" value={a} onChange={(e) => setC({ ...c, a: e.target.value })} opciones={monedas.map((m) => [m, m])} />
        </div>
      </Banda>
      <AvisosDatos />
      <Panel titulo="Tasas guardadas" nota={admin ? "Todos los totales en dólares usan estas tasas." : "Todos los totales en dólares usan estas tasas. Solo un administrador puede cambiarlas."}>
        {cargando ? <Esqueleto /> : tasas.length === 0 ? <Vacio titulo="No hay tasas guardadas" /> : (
          <ul className="divide-y divide-(--linea)">{tasas.map((t) => (
            <li key={t.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="min-w-40 flex-1"><p className="font-medium">1 {t.currency} = {numero(Number(t.rateToUSD))} USD</p>
                <p className="text-sm text-(--tinta-2)">Cambiada el {new Date(t.updatedAt).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" })}</p></div>
              {admin && t.currency !== "USD" && (edita?.id === t.id ? (
                <form className="grid w-full grid-cols-2 items-end gap-2 *:first:col-span-2 @md:flex @md:w-auto" onSubmit={async (e) => { e.preventDefault(); if (await enviar(() => api("PATCH", `/tasa-cambio/${t.id}`, { rateToUSD: Number(edita.valor) }), `Tasa de ${t.currency} guardada.`)) setEdita(null); }}>
                  <Campo etiqueta="Nueva tasa" type="number" min="0.0001" step="0.0001" required autoFocus value={edita.valor} onChange={(e) => setEdita({ id: t.id, valor: e.target.value })} />
                  <Boton ocupado={ocupado} className="h-11">Guardar</Boton><Boton type="button" variante="suave" className="h-11" onClick={() => setEdita(null)}>Cancelar</Boton>
                </form>
              ) : (
                <div className="flex gap-1">
                  <button aria-label={`Cambiar la tasa de ${t.currency}`} onClick={() => setEdita({ id: t.id, valor: String(Number(t.rateToUSD)) })} className="grid size-11 place-items-center rounded-xl hover:bg-(--lavado-2)"><Pencil size={16} /></button>
                  <button aria-label={`Eliminar la tasa de ${t.currency}`} onClick={() => setBorrar(t)} className="grid size-11 place-items-center rounded-xl hover:bg-(--lavado-2)"><Trash2 size={16} /></button>
                </div>))}
            </li>))}</ul>
        )}
        <div className="mt-3">{mensaje}</div>
        {admin && (
          <form className="mt-4 grid items-end gap-3 border-t border-(--linea) pt-4 @md:grid-cols-[1fr_1fr_auto]" onSubmit={async (e) => {
            e.preventDefault();
            if (await enviar(() => api("POST", "/tasa-cambio", { currency: nueva.moneda.trim().toUpperCase(), rateToUSD: Number(nueva.tasa) }), "Tasa añadida.")) setNueva({ moneda: "", tasa: "" });
          }}>
            <Campo etiqueta="Código de moneda, por ejemplo MXN" required maxLength={3} minLength={3} value={nueva.moneda} onChange={(e) => setNueva({ ...nueva, moneda: e.target.value })} />
            <Campo etiqueta="Cuántos dólares vale 1" type="number" min="0.0001" step="0.0001" required value={nueva.tasa} onChange={(e) => setNueva({ ...nueva, tasa: e.target.value })} />
            <Boton ocupado={ocupado} className="h-11">Añadir tasa</Boton>
          </form>
        )}
      </Panel>
      {borrar && <Confirmar titulo={`¿Eliminar la tasa de ${borrar.currency}?`} detalle={`Las cuentas en ${borrar.currency} dejarán de sumarse en los totales, para todos los usuarios.`} accion="Eliminar tasa" onConfirmar={async () => { await api("DELETE", `/tasa-cambio/${borrar.id}`); await recargar(); }} onCerrar={() => setBorrar(null)} />}
    </>
  );
}
