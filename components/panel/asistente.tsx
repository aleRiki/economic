"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { MessageCircleQuestion, SendHorizontal, Volume2, X } from "lucide-react";
import { responder, SUGERENCIAS, type Respuesta } from "@/lib/asistente";
import { cn } from "@/lib/utils";
import { useDatos } from "./datos";
import { estiloBoton, estiloEnlace } from "./ui";

/** Solo voces del propio equipo: las demás envían el texto a un servicio externo para leerlo. */
function useVoz() {
  const [voz, setVoz] = useState<SpeechSynthesisVoice | null>(null);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const buscar = () => setVoz(speechSynthesis.getVoices().find((v) => v.localService && v.lang.startsWith("es")) ?? null);
    buscar();
    speechSynthesis.addEventListener("voiceschanged", buscar);
    return () => { speechSynthesis.removeEventListener("voiceschanged", buscar); speechSynthesis.cancel(); };
  }, []);
  return voz && ((texto: string) => {
    const frase = new SpeechSynthesisUtterance(texto);
    frase.voice = voz; frase.lang = voz.lang;
    speechSynthesis.cancel();
    speechSynthesis.speak(frase);
  });
}

const enVozAlta = (r: Respuesta) => [r.texto, ...(r.filas ?? []).map((f) => `${f.nombre}: ${f.valor}`)].join(". ");

export function Asistente({ className }: { className?: string }) {
  const datos = useDatos();
  const dialogo = useRef<HTMLDialogElement>(null);
  const final = useRef<HTMLDivElement>(null);
  const [pregunta, setPregunta] = useState("");
  const [charla, setCharla] = useState<{ pregunta: string; respuesta: Respuesta }[]>([]);
  const leer = useVoz();
  const id = useId();

  useEffect(() => { final.current?.scrollIntoView({ block: "nearest" }); }, [charla]);

  const preguntar = (texto: string) => {
    if (!texto.trim() || datos.cargando) return;
    setCharla((c) => [...c, { pregunta: texto.trim(), respuesta: responder(texto, datos, new Date()) }]);
    setPregunta("");
  };
  const cerrar = () => dialogo.current?.close();

  return (
    <>
      <button onClick={() => dialogo.current?.showModal()} aria-haspopup="dialog" className={cn("flex min-h-11 items-center justify-center gap-2 rounded-xl bg-(--sol) px-3 text-sm font-semibold text-(--tinta) hover:brightness-95 sm:max-lg:min-h-14 sm:max-lg:flex-col sm:max-lg:gap-1 sm:max-lg:px-1 sm:max-lg:text-xs sm:max-lg:bajo:min-h-11", className)}>
        <MessageCircleQuestion size={18} className="shrink-0" /><span className="sm:max-lg:bajo:sr-only">Preguntar</span>
      </button>
      <dialog ref={dialogo} aria-labelledby={id + "t"} onClose={() => { if ("speechSynthesis" in window) speechSynthesis.cancel(); }} onClick={(e) => { if (e.target === dialogo.current) cerrar(); }}
        className="asistente m-0 mt-auto h-[88dvh] max-h-none w-full max-w-none rounded-t-3xl bg-white p-0 text-(--tinta) sm:mt-0 sm:ml-auto sm:h-dvh sm:w-[min(27rem,100vw)] sm:rounded-none sm:rounded-l-3xl">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 p-4 pb-2 sm:p-5 sm:pb-2">
            <h2 id={id + "t"} className="font-titulo text-lg font-semibold">Pregunta por tus datos</h2>
            <button onClick={cerrar} aria-label="Cerrar" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-(--lavado-2)"><X size={18} /></button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-5">
            <p className="mb-4 text-sm text-(--tinta-2)">Responde con lo que ves en el panel. Tus datos no salen de este dispositivo.</p>
            <div role="log" aria-label="Respuestas" className="space-y-5">
              {charla.map(({ pregunta: q, respuesta: r }, i) => (
                <div key={i} className="space-y-2">
                  <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-(--tinte) px-4 py-2.5 text-white">{q}</p>
                  <div className="max-w-[92%] rounded-2xl rounded-bl-sm bg-(--lavado) px-4 py-3">
                    <p>{r.texto}</p>
                    {r.filas && r.filas.length > 0 && (
                      <dl className="mt-3 space-y-2 border-t border-(--linea) pt-3 text-sm">
                        {r.filas.map((f, j) => <div key={j} className="flex flex-wrap justify-between gap-x-3"><dt className="font-medium">{f.nombre}</dt><dd className="tabular-nums">{f.valor}</dd></div>)}
                      </dl>
                    )}
                    {(r.ir || leer) && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-4">
                        {r.ir && <Link href={r.ir.ruta} onClick={cerrar} className={cn(estiloEnlace, "my-0")}>{r.ir.texto}</Link>}
                        {leer && <button onClick={() => leer(enVozAlta(r))} className="flex min-h-11 items-center gap-1.5 text-sm font-medium"><Volume2 size={16} />Escuchar</button>}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div ref={final} className="mt-5 flex flex-wrap gap-2 pb-4">
              {SUGERENCIAS.filter((s) => !charla.some((c) => c.pregunta === s)).map((s) => (
                <button key={s} disabled={datos.cargando} onClick={() => preguntar(s)} className="min-h-11 rounded-full px-4 text-left text-sm font-medium ring-1 ring-[#8b95ab] ring-inset hover:bg-(--lavado) disabled:opacity-60">{s}</button>))}
            </div>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); preguntar(pregunta); }} className="flex gap-2 border-t border-(--linea) p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <label htmlFor={id} className="sr-only">Tu pregunta</label>
            <input id={id} autoFocus autoComplete="off" maxLength={200} value={pregunta} onChange={(e) => setPregunta(e.target.value)} placeholder="¿Cuánto gasté en comida?" className="h-11 min-w-0 flex-1 rounded-xl border border-[#8b95ab] px-3 text-base" />
            <button aria-label="Enviar pregunta" disabled={datos.cargando || !pregunta.trim()} className={estiloBoton.lleno}><SendHorizontal size={18} /></button>
          </form>
        </div>
      </dialog>
    </>
  );
}
