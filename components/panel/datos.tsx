"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { leer, SesionCaducada, type Banco, type Cuenta, type Meta, type Presupuesto, type Tarea, type Tarjeta, type Tasa, type Usuario } from "@/lib/api";
import { mapaTasas, monedaMeta, monedaTarjeta, type Movimiento, type Tasas } from "@/lib/finanzas";

interface Recursos {
  perfil: Usuario | null; cuentas: Cuenta[]; tarjetas: Tarjeta[]; movimientos: Movimiento[]; tasas: Tasa[];
  metas: Meta[]; presupuestos: Presupuesto[]; tareas: Tarea[]; bancos: Banco[];
}
interface Datos extends Recursos {
  cargando: boolean; actualizando: boolean; actualizado: Date | null; mapa: Tasas;
  /** Recursos que no se pudieron leer: su ausencia no debe pasar por un cero. */
  fallos: string[]; recargar: () => Promise<void>;
  /** `null` si no se puede leer la tarjeta: no se supone ninguna moneda. */
  monedaDe: (tarjetaId?: number | null) => string | null; monedaMeta: (m: Meta) => string | null;
}

const VACIO: Recursos = { perfil: null, cuentas: [], tarjetas: [], movimientos: [], tasas: [], metas: [], presupuestos: [], tareas: [], bancos: [] };
const NOMBRES: Record<keyof Recursos, string> = {
  perfil: "tu perfil", cuentas: "las cuentas", tarjetas: "las tarjetas", movimientos: "los movimientos", tasas: "las tasas",
  metas: "las metas", presupuestos: "los presupuestos", tareas: "la lista de compras", bancos: "los bancos",
};
const Contexto = createContext<Datos | null>(null);

export function useDatos() {
  const d = useContext(Contexto);
  if (!d) throw new Error("useDatos necesita ProveedorDatos");
  return d;
}

/** Vive en el layout: al cambiar de sección los datos ya están y no se vuelve a la pantalla de carga. */
export function ProveedorDatos({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [datos, setDatos] = useState<Recursos>(VACIO);
  const [fallos, setFallos] = useState<string[]>([]);
  const [actualizado, setActualizado] = useState<Date | null>(null);
  const [actualizando, setActualizando] = useState(true);

  const recargar = useCallback(async () => {
    setActualizando(true);
    const claves = Object.keys(leer) as (keyof Recursos)[];
    const res = await Promise.allSettled(claves.map((k) => leer[k]()));
    if (res.some((r) => r.status === "rejected" && r.reason instanceof SesionCaducada)) {
      router.replace("/auth/login");
      return;
    }
    const nuevos: Partial<Record<keyof Recursos, unknown>> = {};
    const mal: string[] = [];
    res.forEach((r, i) => (r.status === "fulfilled" ? (nuevos[claves[i]] = r.value) : mal.push(NOMBRES[claves[i]])));
    setDatos((previos) => ({ ...previos, ...(nuevos as Partial<Recursos>) }));
    setFallos(mal);
    setActualizado(new Date());
    setActualizando(false);
  }, [router]);

  useEffect(() => { void recargar(); }, [recargar]);

  const valor = useMemo<Datos>(() => ({
    ...datos, fallos, actualizado, actualizando, recargar, cargando: actualizado === null, mapa: mapaTasas(datos.tasas),
    monedaDe: (id) => monedaTarjeta(datos.tarjetas, id), monedaMeta: (m) => monedaMeta(m, datos.tarjetas, datos.presupuestos),
  }), [datos, fallos, actualizado, actualizando, recargar]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
