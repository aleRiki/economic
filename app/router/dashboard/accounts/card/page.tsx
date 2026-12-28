"use client";

import Link from "next/link";
import { useState } from "react";
import { useDatos } from "@/components/panel/datos";
import { Banda, Boton, Campo, Esqueleto, Panel, Selector, useEnvio, Vacio } from "@/components/panel/ui";
import { api } from "@/lib/api";
import { dinero } from "@/lib/finanzas";

export default function NuevaTarjeta() {
  const { cuentas, cargando } = useDatos();
  const { ocupado, enviar, mensaje } = useEnvio();
  const [numero, setNumero] = useState("");
  const [cuenta, setCuenta] = useState("");

  return (
    <>
      <Banda titulo="Añadir tarjeta" />
      <Panel className="max-w-xl" titulo="Datos de la tarjeta" nota="La tarjeta comparte el saldo de la cuenta que elijas.">
        {cargando ? <Esqueleto /> : cuentas.length === 0 ? <Vacio titulo="Primero necesitas una cuenta"><Link className="underline" href="/router/dashboard/sumbank">Crea una en Bancos</Link></Vacio> : (
          <form className="space-y-4" onSubmit={async (e) => {
            e.preventDefault();
            if (await enviar(() => api("POST", "/card", { number: numero, account: Number(cuenta) }), "Tarjeta añadida.")) { setNumero(""); setCuenta(""); }
          }}>
            <Campo etiqueta="Número de tarjeta" inputMode="numeric" autoComplete="off" pattern="\d{10,19}" title="Entre 10 y 19 cifras, sin espacios" ayuda="Entre 10 y 19 cifras, sin espacios." required value={numero} onChange={(e) => setNumero(e.target.value)} />
            <Selector etiqueta="Cuenta" required value={cuenta} onChange={(e) => setCuenta(e.target.value)} opciones={[["", "Elige una cuenta"], ...cuentas.map((c): [number, string] => [c.id, `${c.name} (${dinero(Number(c.balance), c.type)})`])]} />
            {mensaje}
            <Boton ocupado={ocupado}>Añadir tarjeta</Boton>
          </form>
        )}
      </Panel>
    </>
  );
}
