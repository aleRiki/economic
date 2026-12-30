"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Aviso, Boton, Esqueleto, estiloEnlace, Vacio } from "@/components/panel/ui";
import { avisosEmpresa, importe, moverMes, nombreMes, type DatosEmpresa } from "@/lib/empresa";
import { claveDia } from "@/lib/finanzas";
import { useEmpresa } from "./datos";

/** Franja con la empresa, el mes y la ganancia. Es igual en las dos secciones. */
function Cabecera({ titulo }: { titulo: string }) {
  const { empresas, elegida, elegir, mes, verMes, datos, cargando } = useEmpresa();
  const actual = claveDia(new Date()).slice(0, 7);
  const flecha = "grid size-11 place-items-center rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40";
  const nombre = empresas?.find((e) => e.id === elegida)?.nombre;
  return (
    <header className="banda @container rounded-[1.75rem] bg-(--tinte) p-5 text-white sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-titulo text-2xl font-semibold">{titulo}</h1>
          {empresas && empresas.length > 1 ? (
            <select aria-label="Empresa" value={elegida ?? ""} onChange={(e) => elegir(Number(e.target.value))} className="mt-1 h-11 max-w-full rounded-xl bg-white px-3 text-base text-(--tinta)">
              {empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
          ) : nombre && <p className="text-white/85">{nombre}</p>}
        </div>
        {mes && (
          <div role="group" aria-label="Mes" className="flex items-center gap-2">
            <button className={flecha} aria-label="Mes anterior" onClick={() => verMes(moverMes(mes, -1))}><ChevronLeft size={18} /></button>
            <p aria-live="polite" className="min-w-36 text-center font-medium">{nombreMes(mes)}</p>
            <button className={flecha} aria-label="Mes siguiente" disabled={mes >= actual} onClick={() => verMes(moverMes(mes, 1))}><ChevronRight size={18} /></button>
          </div>
        )}
      </div>
      {cargando ? <div className="mt-6 h-16 w-64 max-w-full rounded-lg bg-white/20 motion-safe:animate-pulse" /> : datos && datos.dias.length > 0 && (
        <div className="mt-6">
          <p className="text-white/85">{(datos.totales.ganancia ?? 0) < 0 ? "Pérdida del mes" : "Ganancia del mes"}</p>
          <p className="mt-1 text-[clamp(1.75rem,12cqi,3.75rem)] leading-tight font-semibold tracking-tight">{importe(datos.totales.ganancia, datos.moneda)}</p>
          <p className="mt-2 max-w-prose text-sm text-white/90">Ventas menos compras y gastos anotados. No es un balance contable ni incluye impuestos.</p>
        </div>
      )}
    </header>
  );
}

/** Resuelve carga, error, sin empresa y mes sin ventas; `children` solo recibe cifras completas. */
export function PantallaEmpresa({ titulo, children }: { titulo: string; children: (datos: DatosEmpresa) => React.ReactNode }) {
  const { empresas, datos, cargando, error, recargar, mes } = useEmpresa();
  return (
    <>
      <Cabecera titulo={titulo} />
      {cargando ? <Esqueleto alto="h-72" />
        : error ? <Aviso tipo="error"><p>{error}</p><Boton variante="suave" className="mt-3" onClick={recargar}>Volver a intentarlo</Boton></Aviso>
        : empresas?.length === 0 ? (
          <Vacio titulo="Tu cuenta no tiene ninguna empresa">
            Aquí entran quienes administran, dirigen o llevan las finanzas de un negocio en StarboardSilver.{" "}
            <Link href="/router/dashboard" className={estiloEnlace}>Volver a Personal</Link>
          </Vacio>
        ) : datos && (
          <>
            {avisosEmpresa(datos).map((a) => <Aviso key={a} tipo="atencion">{a}</Aviso>)}
            {datos.dias.length ? children(datos)
              : <Vacio titulo={datos.actualizado ? `No hay ventas en ${nombreMes(mes!)}` : "Todavía no hay datos"}>
                  {datos.actualizado ? "Prueba con otro mes." : "Las cifras aparecerán cuando lleguen las primeras ventas de tus locales, o cuando te asignen alguno."}
                </Vacio>}
            {datos.actualizado && <p className="text-sm text-(--tinta-2)">Última carga de datos: {new Date(datos.actualizado).toLocaleString("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}. Importes en {datos.moneda}.</p>}
          </>
        )}
    </>
  );
}
