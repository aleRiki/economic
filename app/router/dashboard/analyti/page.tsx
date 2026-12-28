"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { useDatos } from "@/components/panel/datos";
import { AvisosDatos, Banda, Esqueleto, Panel, Vacio } from "@/components/panel/ui";
import { BarrasCategoria, GraficaFlujo, TablaSimple } from "@/components/panel/graficas";
import { ListaMovimientos } from "@/components/panel/movimientos";
import { agrupar, dinero, monedasSinTasa, porCategoria, porMoneda, resumen, serie } from "@/lib/finanzas";

const PERIODOS = [[7, "7 días"], [30, "30 días"], [90, "90 días"], [0, "Todo"]] as const;

export default function Analisis() {
  const { movimientos, mapa, cargando } = useDatos();
  const [dias, setDias] = useState<number>(30);

  const { movs, puntos, semanal } = useMemo(() => {
    const hoy = new Date();
    const primero = movimientos.reduce((min, m) => Math.min(min, +new Date(m.createAt)), +hoy);
    const desde = dias ? new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - dias + 1) : new Date(new Date(primero).setHours(0, 0, 0, 0));
    const todos = serie(movimientos, mapa, desde, hoy);
    const semanal = todos.length > 31;
    return { movs: movimientos.filter((m) => new Date(m.createAt) >= desde), puntos: semanal ? agrupar(todos, 7) : todos, semanal };
  }, [movimientos, mapa, dias]);

  const r = resumen(movs, mapa);
  const gastos = porCategoria(movs, mapa, "withdraw");
  const ingresos = porCategoria(movs, mapa, "deposit");
  const sinTasa = monedasSinTasa(movs, mapa);

  return (
    <>
      <Banda titulo="Análisis" etiqueta={r.neto >= 0 ? "Te ha quedado en el periodo" : "Has gastado de más en el periodo"} cifra={dinero(Math.abs(r.neto))}
        nota={`${dinero(r.ingresos)} de ingresos y ${dinero(r.gastos)} de gastos, convertidos a dólares.`} />
      <AvisosDatos sinTasa={sinTasa} />
      <div role="group" aria-label="Periodo" className="flex w-full rounded-xl bg-white p-1 sm:w-fit">
        {PERIODOS.map(([v, n]) => (
          <button key={v} onClick={() => setDias(v)} aria-pressed={dias === v} className={`relative min-h-11 flex-1 rounded-lg px-2 text-sm whitespace-nowrap sm:px-5 font-medium ${dias === v ? "text-white" : ""}`}>
            {dias === v && <motion.span layoutId="periodo" className="absolute inset-0 rounded-lg bg-(--tinte)" transition={{ duration: 0.25 }} />}
            <span className="relative">{n}</span>
          </button>
        ))}
      </div>
      <Panel titulo="Ingresos y gastos" nota={semanal ? "Por semana, en dólares" : "Por día, en dólares"}>
        {cargando ? <Esqueleto alto="h-72" /> : movs.length ? <GraficaFlujo datos={puntos} semanal={semanal} /> : <Vacio titulo="Sin movimientos en este periodo">Elige un periodo más largo.</Vacio>}
      </Panel>
      <div className="grid gap-4 @[45rem]:grid-cols-2">
        <Panel titulo="En qué se va el dinero">{cargando ? <Esqueleto /> : gastos.length ? <BarrasCategoria key={dias} datos={gastos} color="var(--gastos)" /> : <Vacio titulo="Sin gastos en este periodo" />}</Panel>
        <Panel titulo="De dónde viene">{cargando ? <Esqueleto /> : ingresos.length ? <BarrasCategoria key={dias} datos={ingresos} color="var(--ingresos)" /> : <Vacio titulo="Sin ingresos en este periodo" />}</Panel>
      </div>
      <Panel titulo="Actividad por moneda" nota="Importes en su moneda original, sin convertir">
        {cargando ? <Esqueleto /> : <>
          {/* La tabla no cabe en un móvil: ahí cada moneda es un bloque. */}
          <ul className="divide-y divide-(--linea) text-sm @md:hidden">{porMoneda(movs).map((m) => (
            <li key={m.moneda} className="py-3">
              <p className="flex justify-between gap-3"><span className="font-semibold">{m.moneda}</span><span className="text-(--tinta-2)">{m.movimientos} {m.movimientos === 1 ? "movimiento" : "movimientos"}</span></p>
              <p className="mt-1 flex justify-between gap-3"><span>Ingresos</span><span className="tabular-nums">{dinero(m.ingresos, m.moneda)}</span></p>
              <p className="flex justify-between gap-3"><span>Gastos</span><span className="tabular-nums">{dinero(m.gastos, m.moneda)}</span></p>
            </li>))}</ul>
          <div className="hidden @md:block"><TablaSimple cabeceras={["Moneda", "Movimientos", "Ingresos", "Gastos"]}
            filas={porMoneda(movs).map((m) => [m.moneda, m.movimientos, dinero(m.ingresos, m.moneda), dinero(m.gastos, m.moneda)])} /></div>
        </>}
      </Panel>
      <Panel titulo="Movimientos del periodo">{cargando ? <Esqueleto /> : <ListaMovimientos movimientos={movs} />}</Panel>
    </>
  );
}
