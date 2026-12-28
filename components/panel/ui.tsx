"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CircleAlert, CircleCheck, LoaderCircle, RefreshCw, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import { LIMITE_MOVIMIENTOS } from "@/lib/api";
import { avisosDatos } from "@/lib/avisos";
import { useDatos } from "./datos";

/** Franja de color de la sección: título, cifra principal y, si la hay, su gráfica. */
export function Banda({ titulo, etiqueta, cifra, nota, children }: {
  titulo: string; etiqueta?: string; cifra?: React.ReactNode; nota?: React.ReactNode; children?: React.ReactNode;
}) {
  const { actualizado, actualizando, recargar, cargando } = useDatos();
  return (
    <header className="banda @container rounded-[1.75rem] bg-(--tinte) p-5 text-white sm:p-6 bajo:p-4 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="font-titulo text-2xl font-semibold">{titulo}</h1>
        <button onClick={recargar} disabled={actualizando} className="flex shrink-0 items-center gap-2 min-h-11 rounded-full bg-white/15 px-4 text-sm hover:bg-white/25">
          <RefreshCw size={14} className={cn(actualizando && "motion-safe:animate-spin")} />
          <span aria-live="polite">{actualizado ? `Actualizado a las ${actualizado.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}` : "Cargando"}</span>
        </button>
      </div>
      {etiqueta && (
        <div className="mt-6 bajo:mt-3">
          <p className="text-white/85">{etiqueta}</p>
          {cargando ? <div className="mt-2 h-12 w-64 max-w-full rounded-lg bg-white/20 motion-safe:animate-pulse" />
            : <p className="mt-1 text-[clamp(1.75rem,12cqi,3.75rem)] leading-tight font-semibold tracking-tight bajo:text-3xl">{cifra}</p>}
          {!cargando && nota && <div className="mt-2 max-w-prose text-sm text-white/90">{nota}</div>}
        </div>
      )}
      {!cargando && children}
    </header>
  );
}

export function Panel({ titulo, nota, accion, className, children }: {
  titulo: string; nota?: React.ReactNode; accion?: React.ReactNode; className?: string; children: React.ReactNode;
}) {
  return (
    <section className={cn("@container min-w-0 rounded-2xl bg-white p-4 sm:p-5 lg:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-titulo text-lg font-semibold">{titulo}</h2>
          {nota && <p className="mt-0.5 text-sm text-(--tinta-2)">{nota}</p>}
        </div>
        {accion}
      </div>
      {children}
    </section>
  );
}

export function Boton({ ocupado, variante = "lleno", className, children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  ocupado?: boolean; variante?: "lleno" | "suave" | "peligro";
}) {
  return (
    <button {...p} disabled={ocupado || p.disabled} className={cn(estiloBoton[variante], className)}>
      {ocupado && <LoaderCircle size={16} className="motion-safe:animate-spin" />}{children}
    </button>
  );
}
const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors disabled:opacity-60 ";
export const estiloBoton = {
  lleno: base + "bg-(--tinte) text-white hover:brightness-110",
  suave: base + "bg-(--lavado-2) text-(--tinta) hover:bg-(--lavado)",
  peligro: base + "bg-[#c8102e] text-white hover:brightness-110",
};

/** Enlace de texto con altura suficiente para tocarlo. */
export const estiloEnlace = "-my-2 inline-flex min-h-11 items-center text-sm font-medium underline";

const control = "mt-1 block h-11 w-full min-w-0 rounded-xl border border-[#8b95ab] bg-white px-3 text-base text-(--tinta)";
export function Campo({ etiqueta, ayuda, ...p }: React.InputHTMLAttributes<HTMLInputElement> & { etiqueta: string; ayuda?: string }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-sm font-medium">{etiqueta}</label>
      <input id={id} aria-describedby={ayuda ? id + "a" : undefined} {...p} className={control} />
      {ayuda && <p id={id + "a"} className="mt-1 text-xs text-(--tinta-2)">{ayuda}</p>}
    </div>
  );
}
export function Selector({ etiqueta, opciones, ...p }: React.SelectHTMLAttributes<HTMLSelectElement> & { etiqueta: string; opciones: [string | number, string][] }) {
  const id = useId();
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-sm font-medium">{etiqueta}</label>
      <select id={id} {...p} className={control}>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  );
}

export function Aviso({ tipo, children }: { tipo: "error" | "bien" | "atencion"; children: React.ReactNode }) {
  const [Icono, color] = { error: [CircleAlert, "text-[#c8102e]"], bien: [CircleCheck, "text-[#006c10]"], atencion: [TriangleAlert, "text-[#8a5a00]"] }[tipo] as [typeof CircleAlert, string];
  return (
    <div role={tipo === "error" ? "alert" : "status"} className="flex items-start gap-2 rounded-xl bg-white p-3 text-sm ring-1 ring-(--linea)">
      <Icono size={18} className={cn("mt-px shrink-0", color)} /><div>{children}</div>
    </div>
  );
}

/** Avisa de lo que falta en las cifras en vez de dibujarlas como si estuvieran completas. */
export function AvisosDatos({ sinTasa = [] }: { sinTasa?: string[] }) {
  const { fallos, movimientos } = useDatos();
  return (
    <>
      {avisosDatos({ fallos, sinTasa, movimientos: movimientos.length, limite: LIMITE_MOVIMIENTOS }).map((a) => <Aviso key={a.texto} tipo={a.tipo}>{a.texto}</Aviso>)}
    </>
  );
}

export function Vacio({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-(--lavado) p-6 text-center">
      <p className="font-semibold">{titulo}</p>
      {children && <div className="mt-1 text-sm text-(--tinta-2)">{children}</div>}
    </div>
  );
}

export function Esqueleto({ alto = "h-40" }: { alto?: string }) {
  return <div role="status" aria-label="Cargando" className={cn("rounded-xl bg-(--lavado) motion-safe:animate-pulse", alto)} />;
}

export function Medidor({ porcentaje, color = "var(--tinte)", nombre }: { porcentaje: number; color?: string; nombre: string }) {
  const v = Math.min(100, Math.max(0, porcentaje));
  return (
    <div role="progressbar" aria-label={nombre} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}
      className="medidor h-2.5 overflow-hidden rounded-full" style={{ background: `color-mix(in oklab, ${color} 18%, white)` }}>
      <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${v}%`, background: color }} />
    </div>
  );
}

/** Ventana para un formulario corto. Se cierra con Escape, con «Cancelar» o al guardar. */
export function Dialogo({ titulo, onCerrar, children }: { titulo: string; onCerrar: () => void; children: (cerrar: () => void) => React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onCerrar} aria-label={titulo} className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl p-5 text-(--tinta) sm:p-6">
      <h2 className="mb-4 font-titulo text-lg font-semibold">{titulo}</h2>
      {children(() => ref.current?.close())}
    </dialog>
  );
}

export function Confirmar({ titulo, detalle, accion, onConfirmar, onCerrar }: {
  titulo: string; detalle: string; accion: string; onConfirmar: () => Promise<void>; onCerrar: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} onClose={onCerrar} aria-label={titulo} className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl p-6 text-(--tinta)">
      <h2 className="font-titulo text-lg font-semibold">{titulo}</h2>
      <p className="mt-2 text-sm text-(--tinta-2)">{detalle}</p>
      {error && <div className="mt-3"><Aviso tipo="error">{error}</Aviso></div>}
      <div className="mt-5 flex justify-end gap-2">
        <Boton variante="suave" autoFocus onClick={() => ref.current?.close()}>Cancelar</Boton>
        <Boton variante="peligro" ocupado={ocupado} onClick={async () => {
          setOcupado(true); setError("");
          try { await onConfirmar(); ref.current?.close(); } catch (e) { setError((e as Error).message); setOcupado(false); }
        }}>{accion}</Boton>
      </div>
    </dialog>
  );
}

/** Estado común de los formularios: ocupado, mensaje y recarga de los datos tras guardar. */
export function useEnvio() {
  const { recargar } = useDatos();
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "error" | "bien"; texto: string } | null>(null);
  const enviar = async (accion: () => Promise<unknown>, exito: string) => {
    setOcupado(true); setAviso(null);
    try { await accion(); await recargar(); setAviso({ tipo: "bien", texto: exito }); return true; }
    catch (e) { setAviso({ tipo: "error", texto: (e as Error).message }); return false; }
    finally { setOcupado(false); }
  };
  return { ocupado, enviar, setAviso, mensaje: aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso> };
}
