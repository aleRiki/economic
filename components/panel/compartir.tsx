import { useEffect, useState } from "react";
import { Aviso, Boton, Campo, Esqueleto } from "@/components/panel/ui";
import { api, buscarPersona, type Usuario } from "@/lib/api";
import { faltaEnBusqueda, sumarPersona } from "@/lib/compartir";

/** Con quién se comparte: quienes ya comparten algo, y a los demás por su correo. */
export function Compartir({ yo, elegidas, onCambio }: { yo?: Usuario | null; elegidas: number[]; onCambio: (ids: number[]) => void }) {
  const [personas, setPersonas] = useState<Usuario[] | null>(null);
  const [correo, setCorreo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "error" | "bien"; texto: string } | null>(null);

  useEffect(() => {
    api<Usuario[]>("GET", "/users").then(setPersonas).catch(() => setPersonas([]));
  }, []);

  const agregar = async () => {
    const falta = faltaEnBusqueda(correo, yo?.email);
    if (falta) return setAviso({ tipo: "error", texto: falta });
    setOcupado(true); setAviso(null);
    try {
      const persona = await buscarPersona(correo.trim());
      setPersonas((p) => sumarPersona(p ?? [], persona));
      if (!elegidas.includes(persona.id)) onCambio([...elegidas, persona.id]);
      setCorreo("");
      setAviso({ tipo: "bien", texto: `Agregaste a ${persona.name}.` });
    } catch (e) {
      setAviso({ tipo: "error", texto: (e as Error).message });
    } finally {
      setOcupado(false);
    }
  };

  if (!personas) return <Esqueleto alto="h-16" />;
  const otras = personas.filter((u) => u.id !== yo?.id);
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">Compartir con</legend>
      {otras.length > 0 && (
        <div className="max-h-48 space-y-1 overflow-y-auto">{otras.map((u) => (
          <label key={u.id} className="flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 shrink-0 accent-(--tinte)" checked={elegidas.includes(u.id)} onChange={() => onCambio(elegidas.includes(u.id) ? elegidas.filter((i) => i !== u.id) : [...elegidas, u.id])} />
            <span className="min-w-0 break-words">{u.name} <span className="text-(--tinta-2)">{u.email}</span></span>
          </label>))}
        </div>)}
      {/* Enter busca a la persona en vez de crear la cuenta a medias. */}
      <Campo etiqueta="Correo de la persona" ayuda="El mismo con el que entra en FinanceHom." type="email" autoComplete="off" value={correo} onChange={(e) => setCorreo(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (!ocupado) void agregar(); } }} />
      <Boton type="button" variante="suave" ocupado={ocupado} onClick={() => void agregar()}>Agregar persona</Boton>
      {aviso && <Aviso tipo={aviso.tipo}>{aviso.texto}</Aviso>}
    </fieldset>
  );
}
