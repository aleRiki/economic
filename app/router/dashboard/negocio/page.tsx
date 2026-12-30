"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Aviso, Boton, Campo, Esqueleto, estiloBoton, estiloEnlace, Panel, Vacio } from "@/components/panel/ui";
import { leerUnion, SesionCaducada, unirCuenta } from "@/lib/api";
import { faltaEnUnion } from "@/lib/union";

type Estado = "cargando" | "disponible" | "unida" | "apagada" | "error";

function Formulario() {
  const router = useRouter();
  const [f, setF] = useState({ clave: "", correo: "", claveStarboard: "" });
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const cambiar = (campo: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [campo]: e.target.value });
  return (
    <form noValidate className="max-w-md space-y-6" onSubmit={async (e) => {
      e.preventDefault();
      const falta = faltaEnUnion(f);
      setError(falta ?? "");
      if (falta) return;
      setOcupado(true);
      try { await unirCuenta(f); router.push("/router/empresa"); }
      catch (err) {
        if (err instanceof SesionCaducada) return router.replace("/auth/login");
        setError((err as Error).message); setOcupado(false);
      }
    }}>
      <fieldset>
        <legend className="mb-2 font-semibold">Tu cuenta de FinanceHom</legend>
        <Campo etiqueta="Contraseña de FinanceHom" type="password" autoComplete="off" required value={f.clave} onChange={cambiar("clave")} />
      </fieldset>
      <fieldset className="space-y-4">
        <legend className="mb-2 font-semibold">Tu cuenta de StarboardSilver</legend>
        <Campo etiqueta="Correo de StarboardSilver" type="email" autoComplete="off" required value={f.correo} onChange={cambiar("correo")} />
        <Campo etiqueta="Contraseña de StarboardSilver" type="password" autoComplete="off" required value={f.claveStarboard} onChange={cambiar("claveStarboard")} />
      </fieldset>
      <Aviso tipo="atencion">Después entrarás aquí con el correo y la contraseña de StarboardSilver. Los de ahora dejarán de servir y tendrás que volver a entrar en tus otros dispositivos.</Aviso>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton ocupado={ocupado} className="h-12 w-full">Unir mis cuentas</Boton>
    </form>
  );
}

export default function UnirNegocio() {
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>("cargando");
  const cargar = useCallback(() => {
    leerUnion().then(
      (u) => setEstado(u.unida ? "unida" : u.disponible ? "disponible" : "apagada"),
      (e) => (e instanceof SesionCaducada ? router.replace("/auth/login") : setEstado("error")),
    );
  }, [router]);
  useEffect(cargar, [cargar]);
  return (
    <>
      <header className="banda rounded-[1.75rem] bg-(--tinte) p-5 text-white sm:p-6 lg:p-8">
        <h1 className="font-titulo text-2xl font-semibold">Une tu cuenta del negocio</h1>
        <p className="mt-2 max-w-prose text-white/90">Una sola contraseña para los dos sistemas, y las cifras de tu empresa aquí si tu puesto permite verlas. Tus cuentas personales no se comparten con el negocio.</p>
      </header>
      <Panel titulo="Demuestra que las dos cuentas son tuyas">
        {estado === "cargando" ? <Esqueleto alto="h-72" />
          : estado === "disponible" ? <Formulario />
          : estado === "unida" ? <Vacio titulo="Tus cuentas ya están unidas"><Link href="/router/empresa" className={estiloBoton.lleno + " mt-3"}>Ver mi empresa</Link></Vacio>
          : estado === "error" ? <Aviso tipo="error"><p>No se pudo comprobar tu cuenta.</p><Boton variante="suave" className="mt-3" onClick={() => { setEstado("cargando"); cargar(); }}>Volver a intentarlo</Boton></Aviso>
          : <Vacio titulo="Ahora no se pueden unir cuentas"><Link href="/router/dashboard" className={estiloEnlace}>Volver a Inicio</Link></Vacio>}
      </Panel>
    </>
  );
}
