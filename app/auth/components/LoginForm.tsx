"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { loginUser } from "@/lib/auth-service";
import { Acceso } from "@/components/panel/acceso";
import { Boton, Campo } from "@/components/panel/ui";

export const CipherAccessPortal = () => {
  const router = useRouter();
  const [f, setF] = useState({ email: "", password: "" });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  return (
    <Acceso titulo="Inicia sesión" tinte="#002a8f">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault(); setOcupado(true); setError("");
        try { await loginUser(f); router.push("/router/dashboard"); } catch (err) { setError((err as Error).message); setOcupado(false); }
      }}>
        <Campo etiqueta="Correo electrónico" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Campo etiqueta="Contraseña" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        {error && <p role="alert" className="text-sm font-medium text-[#b02526]">{error}</p>}
        <Boton ocupado={ocupado} className="h-12 w-full">Iniciar sesión</Boton>
      </form>
      <p className="mt-6 text-sm">¿Aún no tienes cuenta? <Link href="/auth/register" className="-my-3 inline-block py-3 font-semibold underline">Crear cuenta</Link></p>
    </Acceso>
  );
};
