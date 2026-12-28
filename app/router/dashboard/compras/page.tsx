"use client";

import Link from "next/link";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useDatos } from "@/components/panel/datos";
import { AvisosDatos, Banda, Boton, Campo, Confirmar, Esqueleto, Panel, Selector, useEnvio, Vacio } from "@/components/panel/ui";
import { api, crearMovimiento, type Tarea } from "@/lib/api";
import { CATEGORIAS, dinero } from "@/lib/finanzas";

export default function Compras() {
  const { tareas, presupuestos, cargando, recargar, monedaDe } = useDatos();
  const { ocupado, enviar, mensaje } = useEnvio();
  const [titulo, setTitulo] = useState("");
  const [presupuesto, setPresupuesto] = useState("");
  const [abierta, setAbierta] = useState<number | null>(null);
  const [borrar, setBorrar] = useState<Tarea | null>(null);
  const pendientes = tareas.filter((t) => !t.isCompleted);
  const hechas = tareas.filter((t) => t.isCompleted);
  const moneda = (t: Tarea) => monedaDe(presupuestos.find((p) => p.id === t.presupuesto?.id)?.card?.id);

  return (
    <>
      <Banda titulo="Compras" etiqueta="Pendiente de comprar" cifra={pendientes.length === 1 ? "1 artículo" : `${pendientes.length} artículos`} />
      <AvisosDatos />
      <div className="grid items-start gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3" titulo="Lista de la compra">
          {cargando ? <Esqueleto /> : (
            <>
              {presupuestos.length === 0 ? <Vacio titulo="Primero necesitas un presupuesto">Cada compra se paga con la tarjeta de un presupuesto. <Link className="underline" href="/router/dashboard/planes">Crear presupuesto</Link></Vacio> : (
                <form className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]" onSubmit={async (e) => {
                  e.preventDefault();
                  if (await enviar(() => api("POST", "/taskt", { title: titulo, description: "", type: "Compras", presupuestoId: Number(presupuesto || presupuestos[0].id) }), "Añadido a la lista.")) setTitulo("");
                }}>
                  <Campo etiqueta="Artículo" required value={titulo} onChange={(e) => setTitulo(e.target.value)} />
                  <Selector etiqueta="Presupuesto" value={presupuesto || presupuestos[0].id} onChange={(e) => setPresupuesto(e.target.value)} opciones={presupuestos.map((p) => [p.id, p.name])} />
                  <Boton ocupado={ocupado} className="h-11">Añadir</Boton>
                </form>
              )}
              <div className="mt-3">{mensaje}</div>
              {pendientes.length === 0 ? <div className="mt-4"><Vacio titulo="No queda nada por comprar" /></div> : (
                <ul className="mt-4 divide-y divide-(--linea)">{pendientes.map((t) => (
                  <li key={t.id} className="py-3">
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1"><p className="font-medium">{t.title}</p><p className="text-sm text-(--tinta-2)">{t.presupuesto?.name ?? "Sin presupuesto"}</p></div>
                      <Boton variante="suave" aria-expanded={abierta === t.id} onClick={() => setAbierta(abierta === t.id ? null : t.id)}>Marcar comprado</Boton>
                      <button aria-label={`Quitar ${t.title}`} onClick={() => setBorrar(t)} className="grid size-10 place-items-center rounded-xl hover:bg-(--lavado-2)"><Trash2 size={16} /></button>
                    </div>
                    {abierta === t.id && <Pagar tarea={t} moneda={moneda(t)} />}
                  </li>))}</ul>
              )}
            </>
          )}
        </Panel>
        <Panel className="lg:col-span-2" titulo="Ya comprado" nota="Lo que se pagó por cada artículo">
          {cargando ? <Esqueleto /> : hechas.length === 0 ? <Vacio titulo="Todavía no hay compras">Al marcar un artículo como comprado aparecerá aquí.</Vacio> : (
            <ul className="divide-y divide-(--linea)">{hechas.map((t) => <li key={t.id} className="flex justify-between gap-3 py-3"><span>{t.title}</span><span className="font-semibold tabular-nums">{dinero(Number(t.spentAmount), moneda(t))}</span></li>)}</ul>
          )}
        </Panel>
      </div>
      {borrar && <Confirmar titulo="¿Quitar de la lista?" detalle={`«${borrar.title}» se borrará. No afecta a tus saldos.`} accion="Quitar" onConfirmar={async () => { await api("DELETE", `/taskt/${borrar.id}`); await recargar(); }} onCerrar={() => setBorrar(null)} />}
    </>
  );
}

function Pagar({ tarea, moneda }: { tarea: Tarea; moneda: string }) {
  const { presupuestos } = useDatos();
  const { ocupado, enviar, mensaje } = useEnvio();
  const [monto, setMonto] = useState("");
  const [categoria, setCategoria] = useState("food_groceries");
  // Si el gasto se guardó pero la lista no, reintentar no debe cobrar dos veces.
  const [cobrado, setCobrado] = useState(false);
  const tarjeta = presupuestos.find((p) => p.id === tarea.presupuesto?.id)?.card;
  if (!tarjeta) return <p className="mt-3 text-sm">Este artículo no tiene un presupuesto con tarjeta, así que no se puede registrar el pago.</p>;
  return (
    <form className="mt-3 space-y-3 rounded-xl bg-(--lavado) p-4" onSubmit={(e) => {
      e.preventDefault();
      void enviar(async () => {
        if (!cobrado) {
          await crearMovimiento({ transactionType: "withdraw", category: categoria, amount: Number(monto), description: tarea.title, cardId: tarjeta.id });
          setCobrado(true);
        }
        try { await api("PATCH", `/taskt/${tarea.id}`, { isCompleted: true, spentAmount: Number(monto) }); }
        catch { throw new Error("El gasto ya está registrado, pero el artículo sigue como pendiente. Vuelve a pulsar: no se cobrará otra vez."); }
      }, "Compra registrada.");
    }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo etiqueta={`Cuánto costó, en ${moneda}`} type="number" min="0.01" step="0.01" required disabled={cobrado} value={monto} onChange={(e) => setMonto(e.target.value)} />
        <Selector etiqueta="Categoría" disabled={cobrado} value={categoria} onChange={(e) => setCategoria(e.target.value)} opciones={Object.entries(CATEGORIAS.withdraw)} />
      </div>
      <p className="text-sm text-(--tinta-2)">Se descontará de la tarjeta terminada en {tarjeta.number.slice(-4)}.</p>
      {mensaje}<Boton ocupado={ocupado}>Registrar compra</Boton>
    </form>
  );
}
