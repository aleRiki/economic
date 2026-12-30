"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { leerEmpresa, leerEmpresas, SesionCaducada } from "@/lib/api";
import type { DatosEmpresa, Empresa } from "@/lib/empresa";

interface Contenido {
  /** `null` mientras no se sabe a cuáles pertenece. */
  empresas: Empresa[] | null; elegida: number | null; elegir: (id: number) => void;
  mes: string | null; verMes: (mes: string) => void;
  datos: DatosEmpresa | null; cargando: boolean; error: string; recargar: () => void;
}
const Contexto = createContext<Contenido | null>(null);

export function useEmpresa() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useEmpresa necesita ProveedorEmpresa");
  return c;
}

export function ProveedorEmpresa({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [empresas, setEmpresas] = useState<Empresa[] | null>(null);
  const [elegida, setElegida] = useState<number | null>(null);
  const [mes, setMes] = useState<string | null>(null);
  const [datos, setDatos] = useState<DatosEmpresa | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  // Solo vale la última petición: una lenta no pisa el mes que se eligió después.
  const turno = useRef(0);

  const cargar = useCallback(async (id: number | null, delMes: string | null) => {
    const mio = ++turno.current;
    setCargando(true); setError("");
    try {
      let empresa = id;
      if (empresa === null) {
        const todas = await leerEmpresas();
        if (mio !== turno.current) return;
        setEmpresas(todas);
        empresa = todas[0]?.id ?? null;
        setElegida(empresa);
      }
      const nuevos = empresa === null ? null : await leerEmpresa(empresa, delMes ?? undefined);
      if (mio !== turno.current) return;
      setDatos(nuevos);
      if (nuevos) setMes(nuevos.periodo.desde.slice(0, 7));
    } catch (e) {
      if (mio !== turno.current) return;
      if (e instanceof SesionCaducada) { router.replace("/auth/login"); return; }
      // Las cifras de otro mes o de otra empresa no pueden quedar bajo el nuevo título.
      setDatos(null);
      setError((e as Error).message);
    }
    setCargando(false);
  }, [router]);

  useEffect(() => { void cargar(null, null); }, [cargar]);

  return (
    <Contexto value={{
      empresas, elegida, mes, datos, cargando, error,
      elegir: (id) => { setElegida(id); setMes(null); setDatos(null); void cargar(id, null); },
      verMes: (m) => { setMes(m); setDatos(null); void cargar(elegida, m); },
      recargar: () => void cargar(elegida, mes),
    }}>{children}</Contexto>
  );
}
