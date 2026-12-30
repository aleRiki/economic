"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { entradaLista } from "@/lib/api";
import { loginUser } from "@/lib/auth-service";
import { esperarEntrada } from "@/lib/despertar";
import { Acceso } from "@/components/panel/acceso";
import { Aviso, Boton, Campo } from "@/components/panel/ui";

/** Lo que se espera callando: con el servidor despierto no hace falta decir nada. */
const SILENCIO_MS = 1_500;

export const CipherAccessPortal = () => {
  const router = useRouter();
  const [f, setF] = useState({ email: "", password: "" });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const [dormido, setDormido] = useState(false);
  const espera = useRef<Promise<void>>(undefined);

  // El servidor gratuito se duerme: se le despierta al abrir, no al enviar.
  useEffect(() => {
    let abierta = true;
    const reloj = setTimeout(() => setDormido(true), SILENCIO_MS);
    espera.current = esperarEntrada(entradaLista, { seguir: () => abierta }).then(() => { clearTimeout(reloj); setDormido(false); });
    return () => { abierta = false; clearTimeout(reloj); };
  }, []);

  return (
    <Acceso titulo="Inicia sesión" tinte="#002a8f">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault(); setOcupado(true); setError("");
        try { await espera.current; await loginUser(f); router.push("/router/dashboard"); } catch (err) { setError((err as Error).message); setOcupado(false); }
      }}>
        <Campo etiqueta="Correo electrónico" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        {dormido && <Aviso tipo="atencion">{ocupado ? "El servidor está despertando. Entrarás en cuanto conteste; no cierres esta página." : "El servidor está despertando. Puede tardar un minuto; mientras, escribe tus datos."}</Aviso>}
        {error && <p role="alert" className="text-sm font-medium text-[#b02526]">{error}</p>}
        <Boton ocupado={ocupado} className="h-12 w-full">Iniciar sesión</Boton>
      </form>
      <p className="mt-6 text-sm">¿Aún no tienes cuenta? <Link href="/auth/register" className="-my-3 inline-block py-3 font-semibold underline">Crear cuenta</Link></p>
    </Acceso>
  );
};
