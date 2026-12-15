"use client";
import { useActionState } from "react";
import { mudarPalavraPasse } from "../acoes/auth";
import { Aviso, Botao, Campo, Entrada } from "@/components/ui";

export default function FormPalavraPasse() {
  const [estado, acao, pendente] = useActionState(mudarPalavraPasse, undefined);
  return (
    <form action={acao} className="space-y-3">
      {estado?.erro && <Aviso>{estado.erro}</Aviso>}
      {estado?.ok && <Aviso tipo="ok">{estado.ok}</Aviso>}
      <Campo rotulo="Palavra-passe atual"><Entrada name="atual" type="password" autoComplete="current-password" required /></Campo>
      <Campo rotulo="Nova palavra-passe" ajuda="Mínimo 12 caracteres."><Entrada name="nova" type="password" autoComplete="new-password" required minLength={12} /></Campo>
      <Campo rotulo="Confirmar nova palavra-passe"><Entrada name="confirmar" type="password" autoComplete="new-password" required /></Campo>
      <Botao disabled={pendente}>Guardar</Botao>
    </form>
  );
}
