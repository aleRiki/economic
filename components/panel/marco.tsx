"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, MotionConfig } from "framer-motion";
import { useEffect, useRef } from "react";
import { LogOut } from "lucide-react";
import { CambioPerfil } from "@/components/empresa/cambio-perfil";
import { Asistente } from "./asistente";
import { ProveedorDatos, useDatos } from "./datos";
import { SECCIONES, seccionDe } from "./secciones";

function Usuario() {
  const { perfil } = useDatos();
  const salir = () => {
    ["authToken", "email", "name", "userName"].forEach((k) => localStorage.removeItem(k));
    window.location.href = "/";
  };
  return (
    <div className="flex items-center gap-3">
      <span className="hidden size-10 place-items-center rounded-full bg-(--tinte) font-semibold text-white lg:grid" aria-hidden>{perfil?.name.charAt(0).toUpperCase()}</span>
      <div className="hidden min-w-0 flex-1 text-sm lg:block">
        <p className="truncate font-semibold">{perfil?.name}</p>
        <p className="text-xs wrap-anywhere text-(--tinta-2)">{perfil?.email}</p>
      </div>
      <button onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión" className="grid size-11 place-items-center rounded-xl hover:bg-(--lavado-2)"><LogOut size={18} /></button>
    </div>
  );
}

export function Marco({ children }: { children: React.ReactNode }) {
  const ruta = usePathname();
  const actual = seccionDe(ruta);
  const anterior = useRef(actual);
  const sentido = actual >= anterior.current ? 1 : -1;
  const principal = useRef<HTMLElement>(null);
  const enlace = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    anterior.current = actual;
    principal.current?.scrollTo({ top: 0, behavior: "instant" });
    enlace.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [ruta, actual]);

  return (
    <ProveedorDatos>
      <MotionConfig reducedMotion="user">
        <div className="panel flex h-dvh flex-col sm:flex-row" style={{ "--tinte": SECCIONES[actual].tinte } as React.CSSProperties}>
          {/* Barra inferior en móvil, estrecha con iconos en tableta y móvil apaisado, completa desde lg.
              Con `contents` la cabecera y el menú se colocan arriba y abajo del contenido. */}
          <aside className="contents sm:flex sm:w-22 sm:shrink-0 sm:flex-col sm:gap-4 sm:p-2 sm:py-4 sm:max-lg:corto:w-24 sm:max-lg:corto:gap-1 sm:max-lg:corto:p-1 lg:w-60 lg:gap-8 lg:p-5 lg:corto:gap-2 lg:corto:p-2">
            <div className="flex items-center justify-between py-1 pr-2 pl-3 sm:p-0 sm:max-lg:justify-center sm:max-lg:corto:hidden lg:bajo:hidden">
              <Link href="/router/dashboard" aria-label="FinanceHom" className="flex min-h-11 min-w-11 items-center justify-center px-2 font-titulo text-xl font-bold lg:text-2xl">
                <span className="sm:max-lg:hidden">FinanceHom</span><span className="hidden sm:max-lg:block">FH</span>
              </Link>
              <div className="flex items-center gap-1 sm:hidden"><Asistente /><Usuario /></div>
            </div>
            <CambioPerfil actual="personal" />
            <nav aria-label="Secciones" className="no-scrollbar order-last grid shrink-0 grid-cols-7 border-t border-(--linea) bg-white p-1 sm:order-none sm:flex sm:min-h-0 sm:flex-1 sm:flex-col sm:gap-1 sm:max-lg:corto:grid sm:max-lg:corto:grid-cols-2 sm:max-lg:corto:content-start sm:max-lg:corto:gap-0 lg:corto:gap-0 sm:overflow-y-auto sm:border-0 sm:bg-transparent sm:p-0">
              {SECCIONES.map(({ ruta: r, nombre, icono: Icono }, i) => (
                <Link key={r} href={r} ref={i === actual ? enlace : undefined} aria-current={i === actual ? "page" : undefined}
                  className={`relative flex min-h-12 shrink-0 flex-col items-center justify-center gap-1 rounded-xl text-[0.6875rem] font-medium transition-colors sm:min-h-14 sm:text-xs sm:max-lg:corto:min-h-11 lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base ${i === actual ? "text-white" : "hover:bg-(--lavado-2)"}`}>
                  {i === actual && <motion.span layoutId="seccion" className="absolute inset-0 rounded-xl bg-(--tinte)" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                  <Icono size={18} className={`relative ${i === actual ? "text-(--sol)" : ""}`} /><span className="relative sm:max-lg:corto:sr-only">{nombre}</span>
                </Link>
              ))}
            </nav>
            <Asistente className="hidden sm:flex" />
            <div className="hidden sm:block sm:max-lg:mx-auto"><Usuario /></div>
          </aside>
          <main ref={principal} className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3 pt-0 sm:pt-3 sm:pl-0 lg:p-5 lg:pl-0">
            <motion.div key={ruta} initial={{ opacity: 0, x: 40 * sentido }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.32, ease: [0.3, 0.7, 0.2, 1] }}
              className="@container mx-auto max-w-[100rem] space-y-4 pb-6">
              {children}
            </motion.div>
          </main>
        </div>
      </MotionConfig>
    </ProveedorDatos>
  );
}
