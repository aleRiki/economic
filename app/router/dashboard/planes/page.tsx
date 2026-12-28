"use client";

import { useState } from "react";
import { useDatos } from "@/components/panel/datos";
import { AvisosDatos, Banda, Boton, Campo, Esqueleto, Medidor, Panel, Selector, useEnvio, Vacio } from "@/components/panel/ui";
import { api } from "@/lib/api";
import { dinero, gastoPresupuesto, progresoMeta } from "@/lib/finanzas";

export default function Planes() {
  const { presupuestos, metas, movimientos, monedaDe, cargando } = useDatos();
  const hoy = new Date();
  const pasados = presupuestos.filter((p) => gastoPresupuesto(p, movimientos, hoy).queda < 0).length;

  return (
    <>
      <Banda titulo="Planes" etiqueta="Presupuestos dentro de su límite este mes" cifra={presupuestos.length ? `${presupuestos.length - pasados} de ${presupuestos.length}` : "Ninguno todavía"} />
      <AvisosDatos />
      <div className="grid items-start gap-4 @[45rem]:grid-cols-2">
        <Panel titulo="Presupuestos" nota="Lo gastado este mes con la tarjeta de cada presupuesto">
          {cargando ? <Esqueleto /> : presupuestos.length === 0 ? <Vacio titulo="Sin presupuestos">Crea uno más abajo para poner límite a tus gastos.</Vacio> : (
            <ul className="space-y-6">{presupuestos.map((p) => {
              const g = gastoPresupuesto(p, movimientos, hoy); const m = monedaDe(p.card?.id);
              return (
                <li key={p.id}>
                  <div className="flex items-baseline justify-between gap-3"><h3 className="font-semibold">{p.name}</h3><span className="tabular-nums">{Math.round(g.porcentaje)} %</span></div>
                  <p className="mb-2 text-sm text-(--tinta-2)">{p.description}, tarjeta terminada en {p.card?.number.slice(-4)}</p>
                  <Medidor nombre={`Gastado de ${p.name}`} porcentaje={g.porcentaje} color={g.queda < 0 ? "var(--gastos)" : "var(--tinte)"} />
                  <p className="mt-2 text-sm">{dinero(g.gastado, m)} de {dinero(p.presupuesto, m)}. {g.queda >= 0 ? `Quedan ${dinero(g.queda, m)}.` : <strong>Te has pasado {dinero(-g.queda, m)}.</strong>}</p>
                </li>);
            })}</ul>
          )}
        </Panel>
        <Panel titulo="Metas" nota="Progreso guardado en cada meta">
          {cargando ? <Esqueleto /> : metas.length === 0 ? <Vacio titulo="Sin metas">Crea una meta de ahorro más abajo.</Vacio> : (
            <ul className="space-y-6">{metas.map((x) => {
              const g = progresoMeta(x); const m = x.account?.type ?? monedaDe(x.card?.id);
              return (
                <li key={x.id}>
                  <div className="flex items-baseline justify-between gap-3"><h3 className="font-semibold">{x.name}</h3><span className="tabular-nums">{g.porcentaje} %</span></div>
                  <p className="mb-2 text-sm text-(--tinta-2)">{x.type === "ahorro" ? "Meta de ahorro" : `Meta de gasto${x.presupuesto ? ` en ${x.presupuesto.name}` : ""}`}</p>
                  <Medidor nombre={`Progreso de ${x.name}`} porcentaje={g.porcentaje} color="var(--ingresos)" />
                  <p className="mt-2 text-sm">{dinero(g.logrado, m)} de {dinero(g.objetivo, m)}. {g.porcentaje >= 100 ? "Meta cumplida." : `Faltan ${dinero(g.objetivo - g.logrado, m)}.`}</p>
                </li>);
            })}</ul>
          )}
        </Panel>
        <FormPresupuesto /><FormMeta />
      </div>
    </>
  );
}

function useTarjetas(): [string | number, string][] {
  const { tarjetas } = useDatos();
  return [["", "Elige una tarjeta"], ...tarjetas.map((t): [number, string] => [t.id, `${t.account.name}, ${t.account.type}, termina en ${t.number.slice(-4)}`])];
}

function FormPresupuesto() {
  const { ocupado, enviar, mensaje } = useEnvio();
  const opciones = useTarjetas();
  const [f, setF] = useState({ nombre: "", detalle: "", limite: "", tarjeta: "" });
  return (
    <Panel titulo="Nuevo presupuesto">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        if (await enviar(() => api("POST", "/presupuesto", { name: f.nombre, description: f.detalle, presupuesto: Number(f.limite), cardId: Number(f.tarjeta) }), "Presupuesto creado.")) setF({ nombre: "", detalle: "", limite: "", tarjeta: "" });
      }}>
        <Campo etiqueta="Nombre" required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        <Campo etiqueta="Para qué es" required value={f.detalle} onChange={(e) => setF({ ...f, detalle: e.target.value })} />
        <Selector etiqueta="Tarjeta" required opciones={opciones} value={f.tarjeta} onChange={(e) => setF({ ...f, tarjeta: e.target.value })} />
        <Campo etiqueta="Límite al mes" ayuda="Sin decimales, en la moneda de la tarjeta." type="number" min="1" step="1" required value={f.limite} onChange={(e) => setF({ ...f, limite: e.target.value })} />
        {mensaje}<Boton ocupado={ocupado}>Crear presupuesto</Boton>
      </form>
    </Panel>
  );
}

function FormMeta() {
  const { ocupado, enviar, mensaje } = useEnvio();
  const opciones = useTarjetas();
  const [f, setF] = useState({ nombre: "", objetivo: "", tarjeta: "" });
  return (
    <Panel titulo="Nueva meta de ahorro">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault();
        if (await enviar(() => api("POST", "/metas", { name: f.nombre, type: "ahorro", amount: Number(f.objetivo), cardId: Number(f.tarjeta) }), "Meta creada.")) setF({ nombre: "", objetivo: "", tarjeta: "" });
      }}>
        <Campo etiqueta="Nombre" required value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        <Selector etiqueta="Tarjeta donde ahorras" required opciones={opciones} value={f.tarjeta} onChange={(e) => setF({ ...f, tarjeta: e.target.value })} />
        <Campo etiqueta="Cuánto quieres reunir" ayuda="En la moneda de la tarjeta." type="number" min="0.01" step="0.01" required value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })} />
        {mensaje}<Boton ocupado={ocupado}>Crear meta</Boton>
      </form>
    </Panel>
  );
}
