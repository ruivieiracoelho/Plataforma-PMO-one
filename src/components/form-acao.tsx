"use client";
import { useActionState, type ReactNode } from "react";
import { Aviso } from "./ui";

export type EstadoAcao = { erro?: string; ok?: string } | undefined;

/** Formulário cujo resultado é mostrado no próprio sítio (não passa mensagens pelo URL). */
export default function FormAcao({ acao, children, className }: {
  acao: (e: EstadoAcao, fd: FormData) => Promise<EstadoAcao>;
  children: ReactNode;
  className?: string;
}) {
  const [estado, executar, pendente] = useActionState(acao, undefined);
  return (
    <form action={executar} className={className} aria-busy={pendente}>
      {children}
      {estado?.erro && <div className="mt-2 w-full basis-full"><Aviso>{estado.erro}</Aviso></div>}
      {estado?.ok && <div className="mt-2 w-full basis-full"><Aviso tipo="ok">{estado.ok}</Aviso></div>}
    </form>
  );
}
