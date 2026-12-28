"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { useDatos } from "@/components/panel/datos";
import { Aviso, AvisosDatos, Banda, Boton, Campo, Confirmar, Esqueleto, Panel, Selector, useEnvio, Vacio } from "@/components/panel/ui";
import { api, crearMovimiento, leer, type Tarea } from "@/lib/api";
import { leerRegistro, olvidarComprados, pagarCompra } from "@/lib/compra";
import { CATEGORIAS, dinero } from "@/lib/finanzas";
import { describir } from "@/lib/tarjeta";

export default function Compras() {
  const { tareas, presupuestos, cargando, recargar, monedaDe } = useDatos();
  const { ocupado, enviar, mensaje } = useEnvio();
  const [titulo, setTitulo] = useState("");
  const [presupuesto, setPresupuesto] = useState("");
  const [abierta, setAbierta] = useState<number | null>(null);
  const [borrar, setBorrar] = useState<Tarea | null>(null);
  const pendientes = tareas.filter((t) => !t.isCompleted);
  const hechas = tareas.filter((t) => t.isCompleted);
  useEffect(() => { olvidarComprados(almacen(), tareas.filter((t) => t.isCompleted).map((t) => t.id)); }, [tareas]);
  const moneda = (t: Tarea) => monedaDe(presupuestos.find((p) => p.id === t.presupuesto?.id)?.card?.id);

  return (
    <>
      <Banda titulo="Compras" etiqueta="Pendiente de comprar" cifra={pendientes.length === 1 ? "1 artículo" : `${pendientes.length} artículos`} />
      <AvisosDatos />
      <div className="grid items-start gap-4 @[45rem]:grid-cols-5">
        <Panel className="@[45rem]:col-span-3" titulo="Lista de la compra">
          {cargando ? <Esqueleto /> : (
            <>
              {presupuestos.length === 0 ? <Vacio titulo="Primero necesitas un presupuesto">Cada compra se paga con la tarjeta de un presupuesto. <Link className="underline" href="/router/dashboard/planes">Crear presupuesto</Link></Vacio> : (
                <form className="grid items-end gap-3 @md:grid-cols-[1fr_1fr_auto]" onSubmit={async (e) => {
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
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="min-w-40 flex-1"><p className="font-medium">{t.title}</p><p className="text-sm text-(--tinta-2)">{t.presupuesto?.name ?? "Sin presupuesto"}</p></div>
                      <Boton variante="suave" aria-expanded={abierta === t.id} onClick={() => setAbierta(abierta === t.id ? null : t.id)}>Marcar comprado</Boton>
                      <button aria-label={`Quitar ${t.title}`} onClick={() => setBorrar(t)} className="grid size-11 place-items-center rounded-xl hover:bg-(--lavado-2)"><Trash2 size={16} /></button>
                    </div>
                    {abierta === t.id && <Pagar tarea={t} moneda={moneda(t)} />}
                  </li>))}</ul>
              )}
            </>
          )}
        </Panel>
        <Panel className="@[45rem]:col-span-2" titulo="Ya comprado" nota="Lo que se pagó por cada artículo">
          {cargando ? <Esqueleto /> : hechas.length === 0 ? <Vacio titulo="Todavía no hay compras">Al marcar un artículo como comprado aparecerá aquí.</Vacio> : (
            <ul className="divide-y divide-(--linea)">{hechas.map((t) => <li key={t.id} className="flex justify-between gap-3 py-3"><span className="min-w-0">{t.title}</span><span className="shrink-0 font-semibold tabular-nums">{dinero(Number(t.spentAmount), moneda(t))}</span></li>)}</ul>
          )}
        </Panel>
      </div>
      {borrar && <Confirmar titulo="¿Quitar de la lista?" detalle={`«${borrar.title}» se borrará. No afecta a tus saldos.`} accion="Quitar" onConfirmar={async () => { await api("DELETE", `/taskt/${borrar.id}`); await recargar(); }} onCerrar={() => setBorrar(null)} />}
    </>
  );
}

/** El navegador puede negar el acceso al almacenamiento (modo privado, bloqueo de datos). */
function almacen() {
  try { return window.localStorage; } catch { return null; }
}

function Pagar({ tarea, moneda }: { tarea: Tarea; moneda: string | null }) {
  const { presupuestos } = useDatos();
  const { ocupado, enviar, mensaje } = useEnvio();
  const [monto, setMonto] = useState("");
  const [categoria, setCategoria] = useState("food_groceries");
  // El registro guardado sobrevive a cerrar el formulario o recargar: lo ya cobrado no se cobra otra vez.
  const [cobrado, setCobrado] = useState(() => leerRegistro(almacen(), tarea.id));
  const marcado = cobrado?.estado === "marcado";
  const tarjeta = presupuestos.find((p) => p.id === tarea.presupuesto?.id)?.card;
  const cardId = tarjeta?.id ?? cobrado?.cardId;
  if (cardId === undefined) return <p className="mt-3 text-sm">Este artículo no tiene un presupuesto con tarjeta, así que no se puede registrar el pago.</p>;
  return (
    <form className="mt-3 space-y-3 rounded-xl bg-(--lavado) p-4" onSubmit={(e) => {
      e.preventDefault();
      void enviar(async () => {
        try {
          await pagarCompra({
            almacen: almacen(), leerMovimientos: leer.movimientos, crearMovimiento,
            marcarArticulo: (id, spentAmount) => api("PATCH", `/taskt/${id}`, { isCompleted: true, spentAmount }),
          }, { id: tarea.id, titulo: tarea.title, cardId, monto: Number(monto), categoria });
        } finally {
          setCobrado(leerRegistro(almacen(), tarea.id));
        }
      }, "Compra registrada.");
    }}>
      <div className="grid gap-3 @md:grid-cols-2">
        <Campo etiqueta={`Cuánto costó, en ${moneda ?? "la moneda de la tarjeta"}`} type="number" min="0.01" step="0.01" required disabled={!!cobrado} value={cobrado ? String(cobrado.monto) : monto} onChange={(e) => setMonto(e.target.value)} />
        <Selector etiqueta="Categoría" disabled={!!cobrado} value={cobrado ? cobrado.categoria : categoria} onChange={(e) => setCategoria(e.target.value)} opciones={Object.entries(CATEGORIAS.withdraw)} />
      </div>
      {!cobrado ? <p className="text-sm text-(--tinta-2)">{tarjeta ? `Se descontará de esta tarjeta: ${describir(tarjeta)}.` : "Se descontará de la tarjeta de su presupuesto, que ahora no se puede leer."}</p>
        : !mensaje && <Aviso tipo="atencion">{marcado ? "La compra ya está registrada, pero la lista no se ha actualizado." : "El gasto ya está registrado y solo falta marcar el artículo."}</Aviso>}
      {mensaje}<Boton ocupado={ocupado}>{marcado ? "Actualizar la lista" : "Registrar compra"}</Boton>
    </form>
  );
}
