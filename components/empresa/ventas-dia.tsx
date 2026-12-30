"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useReducedMotion } from "framer-motion";
import { TablaSimple } from "@/components/panel/graficas";
import { importe } from "@/lib/empresa";
import { fechaDeClave } from "@/lib/finanzas";

const dia = (k: string) => fechaDeClave(k).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
const miles = (n: number) => n.toLocaleString("es-ES", { notation: "compact" });

export function VentasPorDia({ dias, moneda }: { dias: { dia: string; ventas: number }[]; moneda: string }) {
  const quieta = useReducedMotion() ?? false;
  const mejor = dias.reduce((a, b) => (b.ventas > a.ventas ? b : a));
  return (
    <>
      <p className="text-sm text-(--tinta-2)">El mejor día fue el {dia(mejor.dia)}, con {importe(mejor.ventas, moneda)}.</p>
      <div className="mt-3 h-64" aria-hidden>
        <ResponsiveContainer>
          <BarChart data={dias} margin={{ top: 8, right: 0, left: 0, bottom: 0 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="#e7e9f0" />
            <XAxis dataKey="dia" tickFormatter={(k: string) => String(Number(k.slice(8)))} tick={{ fill: "#55607a", fontSize: 12 }} axisLine={{ stroke: "#c2c8d6" }} tickLine={false} minTickGap={16} />
            <YAxis tickFormatter={miles} tick={{ fill: "#55607a", fontSize: 12 }} axisLine={false} tickLine={false} width={56} />
            <Tooltip cursor={{ fill: "var(--lavado)" }} content={({ active, payload }) => active && payload?.length ? (
              <div className="rounded-xl bg-white p-3 text-sm shadow-lg ring-1 ring-(--linea)"><p className="font-semibold">{dia(payload[0].payload.dia)}</p><p>{importe(payload[0].payload.ventas, moneda)}</p></div>
            ) : null} />
            <Bar isAnimationActive={!quieta} dataKey="ventas" fill="var(--tinte)" radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-3 text-sm">
        <summary className="cursor-pointer py-3 text-(--tinta-2)">Ver los datos en tabla</summary>
        <div tabIndex={0} role="region" aria-label="Ventas por día" className="mt-2 max-h-72 overflow-auto"><TablaSimple cabeceras={["Día", "Ventas"]} filas={dias.map((d) => [dia(d.dia), importe(d.ventas, moneda)])} /></div>
      </details>
    </>
  );
}
