"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChartNoAxesCombined, LogOut, Store } from "lucide-react";
import { CambioPerfil } from "./cambio-perfil";
import { ProveedorEmpresa } from "./datos";

/** Un color que no usa ninguna sección personal: se nota en qué perfil estás. Supera 4,5:1 con blanco. */
const TINTE = "#0b5f56";
const SECCIONES = [
  { ruta: "/router/empresa", nombre: "Resumen", icono: ChartNoAxesCombined },
  { ruta: "/router/empresa/locales", nombre: "Locales", icono: Store },
];

function salir() {
  ["authToken", "email", "name", "userName"].forEach((k) => localStorage.removeItem(k));
  window.location.href = "/";
}

export function MarcoEmpresa({ children }: { children: React.ReactNode }) {
  const ruta = usePathname();
  const cerrar = <button onClick={salir} aria-label="Cerrar sesión" title="Cerrar sesión" className="grid size-11 place-items-center rounded-xl hover:bg-(--lavado-2)"><LogOut size={18} /></button>;
  return (
    <ProveedorEmpresa>
      <div className="panel flex h-dvh flex-col sm:flex-row" style={{ "--tinte": TINTE } as React.CSSProperties}>
        <aside className="contents sm:flex sm:w-22 sm:shrink-0 sm:flex-col sm:gap-4 sm:overflow-y-auto sm:p-2 sm:py-4 lg:w-60 lg:gap-6 lg:p-5">
          <div className="flex items-center justify-between py-1 pr-2 pl-3 sm:p-0 sm:max-lg:justify-center">
            <Link href="/router/empresa" className="flex min-h-11 min-w-11 items-center justify-center px-2 font-titulo text-xl font-bold lg:text-2xl">
              <span className="sm:max-lg:sr-only">FinanceHom</span><span aria-hidden className="hidden sm:max-lg:block">FH</span>
            </Link>
            <div className="sm:hidden">{cerrar}</div>
          </div>
          <CambioPerfil actual="empresa" />
          <nav aria-label="Secciones de la empresa" className="order-last grid shrink-0 grid-cols-2 gap-1 border-t border-(--linea) bg-white p-1 sm:order-none sm:flex sm:flex-1 sm:flex-col sm:border-0 sm:bg-transparent sm:p-0">
            {SECCIONES.map(({ ruta: r, nombre, icono: Icono }) => (
              <Link key={r} href={r} aria-current={ruta === r ? "page" : undefined}
                className={`flex min-h-12 shrink-0 flex-col items-center justify-center gap-1 rounded-xl text-xs font-medium lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-base ${ruta === r ? "bg-(--tinte) text-white" : "hover:bg-(--lavado-2)"}`}>
                <Icono size={18} className={ruta === r ? "text-(--sol)" : ""} />{nombre}
              </Link>
            ))}
          </nav>
          <div className="hidden sm:block sm:max-lg:mx-auto">{cerrar}</div>
        </aside>
        <main className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-3 pt-0 sm:pt-3 sm:pl-0 lg:p-5 lg:pl-0">
          <div className="@container mx-auto max-w-[100rem] space-y-4 pb-6">{children}</div>
        </main>
      </div>
    </ProveedorEmpresa>
  );
}
