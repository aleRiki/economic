"use client";

import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "framer-motion";
import { dinero, fechaDeClave, type PuntoSerie } from "@/lib/finanzas";

const corta = (k: string) => fechaDeClave(k).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
const eje = (v: number) => dinero(v, "USD", 0);

interface Punto { active?: boolean; label?: string | number; payload?: readonly { name?: string | number; value?: unknown; dataKey?: unknown }[] }
function Globo({ active, label, payload, colores, prefijo = "" }: Punto & { colores: Record<string, string>; prefijo?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-white p-3 text-sm text-(--tinta) shadow-lg ring-1 ring-(--linea)">
      <p className="mb-1 font-semibold">{prefijo}{corta(String(label))}</p>
      {payload.map((p) => (
        <p key={String(p.dataKey)} className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: colores[String(p.dataKey)] }} />
          <span className="text-(--tinta-2)">{p.name}</span>
          <span className="ml-auto pl-4 font-medium tabular-nums">{dinero(Number(p.value))}</span>
        </p>
      ))}
    </div>
  );
}

/** Va sobre la franja de color: una sola serie en blanco. */
export function GraficaPatrimonio({ datos }: { datos: { clave: string; saldo: number }[] }) {
  const quieta = useReducedMotion() ?? false;
  return (
    <div className="mt-6 h-44 bajo:mt-3 bajo:h-36 2xl:h-64" role="img" aria-label={`Evolución del patrimonio: de ${dinero(datos[0].saldo)} a ${dinero(datos[datos.length - 1].saldo)}`}>
      <ResponsiveContainer>
        <AreaChart data={datos} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#ffffff33" />
          <XAxis dataKey="clave" tickFormatter={corta} tick={{ fill: "#fff", fontSize: 12 }} axisLine={false} tickLine={false} minTickGap={48} />
          <YAxis tickFormatter={eje} tick={{ fill: "#fff", fontSize: 12 }} axisLine={false} tickLine={false} width={72} domain={["auto", "auto"]} tickCount={4} />
          <Tooltip content={(p) => <Globo {...(p as unknown as Punto)} colores={{ saldo: "var(--tinte)" }} />} cursor={{ stroke: "#fff" }} />
          <Area isAnimationActive={!quieta} type="linear" dataKey="saldo" name="Patrimonio" stroke="var(--sol)" strokeWidth={2} fill="none" activeDot={{ r: 5, fill: "var(--sol)", stroke: "var(--tinte)", strokeWidth: 2 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function Leyenda({ elementos }: { elementos: [string, string][] }) {
  return (
    <ul className="flex flex-wrap gap-4 text-sm text-(--tinta-2)">
      {elementos.map(([n, c]) => <li key={n} className="flex items-center gap-2"><span className="size-3 rounded" style={{ background: c }} />{n}</li>)}
    </ul>
  );
}

export function GraficaFlujo({ datos, semanal }: { datos: PuntoSerie[]; semanal: boolean }) {
  const quieta = useReducedMotion() ?? false;
  return (
    <>
      <Leyenda elementos={[["Ingresos", "var(--ingresos)"], ["Gastos", "var(--gastos)"]]} />
      <div className="mt-3 h-72 bajo:h-56 2xl:h-96">
        <ResponsiveContainer>
          <BarChart data={datos} barGap={2} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#e7e9f0" />
            <XAxis dataKey="clave" tickFormatter={corta} tick={{ fill: "#55607a", fontSize: 12 }} axisLine={{ stroke: "#c2c8d6" }} tickLine={false} minTickGap={24} />
            <YAxis tickFormatter={eje} tick={{ fill: "#55607a", fontSize: 12 }} axisLine={false} tickLine={false} width={72} />
            <Tooltip content={(p) => <Globo {...(p as unknown as Punto)} prefijo={semanal ? "Semana del " : ""} colores={{ ingresos: "var(--ingresos)", gastos: "var(--gastos)" }} />} cursor={{ fill: "var(--lavado)" }} />
            <Bar isAnimationActive={!quieta} dataKey="ingresos" name="Ingresos" fill="var(--ingresos)" radius={[4, 4, 0, 0]} maxBarSize={24} />
            <Bar isAnimationActive={!quieta} dataKey="gastos" name="Gastos" fill="var(--gastos)" radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <Tabla resumen="Ver los datos en tabla" cabeceras={[semanal ? "Semana del" : "Día", "Ingresos", "Gastos"]}
        filas={datos.filter((d) => d.ingresos || d.gastos).map((d) => [corta(d.clave), dinero(d.ingresos), dinero(d.gastos)])} />
    </>
  );
}

function Tabla({ resumen, cabeceras, filas }: { resumen: string; cabeceras: string[]; filas: string[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer py-3 text-(--tinta-2)">{resumen}</summary>
      <div className="mt-2 max-h-72 overflow-auto"><TablaSimple cabeceras={cabeceras} filas={filas} /></div>
    </details>
  );
}

/** Primera columna a la izquierda, el resto son cifras. */
export function TablaSimple({ cabeceras, filas }: { cabeceras: string[]; filas: React.ReactNode[][] }) {
  return (
    <table className="w-full text-sm">
      <thead><tr className="border-b border-(--linea) text-(--tinta-2)">
        {cabeceras.map((c, i) => <th key={c} scope="col" className={`py-2 font-medium ${i ? "pl-3 text-right @md:pl-4" : "text-left"}`}>{c}</th>)}
      </tr></thead>
      <tbody>{filas.map((f, i) => (
        <tr key={i} className="border-b border-(--linea) last:border-0">
          {f.map((v, j) => <td key={j} className={`py-2.5 ${j ? "pl-3 text-right whitespace-nowrap tabular-nums @md:pl-4" : ""}`}>{v}</td>)}
        </tr>
      ))}</tbody>
    </table>
  );
}

/** Barras ordenadas, con el importe escrito: un solo color porque la longitud ya es el dato. */
export function BarrasCategoria({ datos, color }: { datos: { categoria: string; nombre: string; usd: number }[]; color: string }) {
  const max = datos[0]?.usd || 1;
  const total = datos.reduce((s, d) => s + d.usd, 0);
  return (
    <ul className="space-y-3">
      {datos.map((d) => (
        <li key={d.categoria}>
          <div className="flex flex-wrap justify-between gap-x-3 text-sm">
            <span>{d.nombre}</span>
            <span className="ml-auto whitespace-nowrap tabular-nums"><span className="mr-3 text-(--tinta-2)">{Math.round((d.usd / total) * 100)} %</span><span className="font-medium">{dinero(d.usd)}</span></span>
          </div>
          <div className="medidor mt-1 h-3"><span className="block h-full rounded-r" style={{ width: `${(d.usd / max) * 100}%`, background: color }} /></div>
        </li>
      ))}
    </ul>
  );
}

const COLOR_MONEDA: Record<string, string> = { USD: "#1a4fc4", EUR: "#1a8fdc", CUP: "#cf142b" };
/** Versión oscura, para llevar texto blanco encima. */
const TARJETA_MONEDA: Record<string, string> = { USD: "#002a8f", EUR: "#0072b1", CUP: "#c8102e" };
export const colorTarjeta = (m: string) => TARJETA_MONEDA[m] ?? "#4a5470";
export const colorMoneda = (m: string) => COLOR_MONEDA[m] ?? "#7a859c";

export function RepartoMonedas({ datos }: { datos: { moneda: string; saldo: number; usd: number; parte: number }[] }) {
  return (
    <div>
      <div className="flex h-3 gap-0.5" aria-hidden>
        {datos.filter((d) => d.parte > 0).map((d) => <span key={d.moneda} className="rounded-full transition-[flex-grow] duration-500" style={{ flex: `${d.parte} 0 0`, background: colorMoneda(d.moneda) }} />)}
      </div>
      <ul className="mt-4 space-y-3">
        {datos.map((d) => (
          <li key={d.moneda} className="flex items-center gap-2 text-sm">
            <span className="size-3 rounded" style={{ background: colorMoneda(d.moneda) }} />
            <span className="font-medium">{d.moneda}</span><span className="text-(--tinta-2)">{Math.round(d.parte * 100)} %</span>
            <span className="ml-auto text-right tabular-nums"><span className="block font-medium">{dinero(d.saldo, d.moneda)}</span>
              {d.moneda !== "USD" && <span className="text-(--tinta-2)">{dinero(d.usd)}</span>}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
