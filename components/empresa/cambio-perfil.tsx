"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Building2, UserRound } from "lucide-react";
import { leerEmpresas } from "@/lib/api";

const PERFILES = [
  { clave: "personal", nombre: "Personal", ruta: "/router/dashboard", icono: UserRound },
  { clave: "empresa", nombre: "Empresa", ruta: "/router/empresa", icono: Building2 },
] as const;

/** Pasa de lo personal a la empresa. En Personal solo aparece si la persona tiene alguna. */
export function CambioPerfil({ actual }: { actual: "personal" | "empresa" }) {
  const [visible, setVisible] = useState(actual === "empresa");
  useEffect(() => {
    if (actual === "empresa") return;
    // Si falla no se avisa aquí: lo personal no depende de ello.
    leerEmpresas().then((e) => setVisible(e.length > 0)).catch(() => {});
  }, [actual]);
  if (!visible) return null;
  return (
    <nav aria-label="Perfil" className="mx-3 mb-2 grid shrink-0 grid-cols-2 gap-1 rounded-2xl bg-(--lavado-2) p-1 sm:mx-0 sm:mb-0 sm:max-lg:grid-cols-1">
      {PERFILES.map(({ clave, nombre, ruta, icono: Icono }) => (
        <Link key={clave} href={ruta} aria-current={clave === actual ? "true" : undefined}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 text-sm font-medium sm:max-lg:text-xs ${clave === actual ? "bg-white shadow-sm" : "hover:bg-white/60"}`}>
          <Icono size={16} className="shrink-0 sm:max-lg:hidden" />{nombre}
        </Link>
      ))}
    </nav>
  );
}
