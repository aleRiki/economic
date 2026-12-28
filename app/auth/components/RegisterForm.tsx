"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { registerUser } from "@/lib/auth-service";
import { Acceso } from "@/components/panel/acceso";
import { Boton, Campo } from "@/components/panel/ui";

export const CipherProfileTerminal = () => {
  const router = useRouter();
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  return (
    <Acceso titulo="Crea tu cuenta" tinte="#0072b1">
      <form className="space-y-4" onSubmit={async (e) => {
        e.preventDefault(); setOcupado(true); setError("");
        try { await registerUser(f); router.push("/auth/login"); } catch (err) { setError((err as Error).message); setOcupado(false); }
      }}>
        <Campo etiqueta="Nombre" autoComplete="name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Campo etiqueta="Correo electrónico" type="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Campo etiqueta="Contraseña" ayuda="Al menos 8 caracteres, con una mayúscula, una minúscula y un número." type="password" autoComplete="new-password" minLength={8} maxLength={72} pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}" title="Al menos 8 caracteres, con una mayúscula, una minúscula y un número" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
        {error && <p role="alert" className="text-sm font-medium text-[#b02526]">{error}</p>}
        <Boton ocupado={ocupado} className="h-12 w-full">Crear cuenta</Boton>
      </form>
      <p className="mt-6 text-sm">¿Ya tienes cuenta? <Link href="/auth/login" className="-my-3 inline-block py-3 font-semibold underline">Iniciar sesión</Link></p>
    </Acceso>
  );
};
