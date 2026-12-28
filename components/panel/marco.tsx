"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion, MotionConfig } from "framer-motion";
import { useEffect, useRef } from "react";
import { LogOut } from "lucide-react";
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
      <span className="hidden size-10 place-items-center rounded-full bg-(--tinte) font-semibold text-white md:grid" aria-hidden>{perfil?.name.charAt(0).toUpperCase()}</span>
      <div className="hidden min-w-0 flex-1 text-sm md:block">
        <p className="truncate font-semibold">{perfil?.name}</p>
        <p className="truncate text-(--tinta-2)">{perfil?.email}</p>
      </div>
      <button onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión" className="grid size-10 place-items-center rounded-xl hover:bg-(--lavado-2)"><LogOut size={18} /></button>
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
        <div className="panel flex h-dvh flex-col md:flex-row" style={{ "--tinte": SECCIONES[actual].tinte } as React.CSSProperties}>
          <aside className="flex shrink-0 flex-col gap-3 p-3 md:w-60 md:gap-8 md:p-5">
            <div className="flex items-center justify-between">
              <Link href="/router/dashboard" className="px-2 font-titulo text-xl font-bold md:text-2xl">FinanceHom</Link>
              <div className="md:hidden"><Usuario /></div>
            </div>
            <nav aria-label="Secciones" className="no-scrollbar flex gap-1 overflow-x-auto md:flex-1 md:flex-col">
              {SECCIONES.map(({ ruta: r, nombre, icono: Icono }, i) => (
                <Link key={r} href={r} ref={i === actual ? enlace : undefined} aria-current={i === actual ? "page" : undefined}
                  className={`relative flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition-colors ${i === actual ? "text-white" : "hover:bg-(--lavado-2)"}`}>
                  {i === actual && <motion.span layoutId="seccion" className="absolute inset-0 rounded-xl bg-(--tinte)" transition={{ type: "spring", stiffness: 420, damping: 36 }} />}
                  <Icono size={18} className={`relative ${i === actual ? "text-(--sol)" : ""}`} /><span className="relative">{nombre}</span>
                </Link>
              ))}
            </nav>
            <div className="hidden md:block"><Usuario /></div>
          </aside>
          <main ref={principal} className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3 pt-0 md:p-5 md:pl-0">
            <motion.div key={ruta} initial={{ opacity: 0, x: 40 * sentido }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.32, ease: [0.3, 0.7, 0.2, 1] }}
              className="mx-auto max-w-6xl space-y-4 pb-10">
              {children}
            </motion.div>
          </main>
        </div>
      </MotionConfig>
    </ProveedorDatos>
  );
}
