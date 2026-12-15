"use client";
import { useActionState } from "react";
import { entrar } from "../acoes/auth";
import { Aviso, Botao, Campo, Entrada } from "@/components/ui";

export default function FormLogin() {
  const [estado, acao, pendente] = useActionState(entrar, undefined);
  return (
    <form action={acao} className="space-y-3">
      {estado?.erro && <Aviso>{estado.erro}</Aviso>}
      <Campo rotulo="Utilizador"><Entrada name="login" autoComplete="username" required autoFocus /></Campo>
      <Campo rotulo="Palavra-passe"><Entrada name="palavraPasse" type="password" autoComplete="current-password" required /></Campo>
      <Botao type="submit" disabled={pendente} className="w-full justify-center">{pendente ? "A entrar…" : "Entrar"}</Botao>
    </form>
  );
}
