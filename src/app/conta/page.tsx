import { exigirUtilizador } from "@/lib/auth";
import Link from "next/link";
import { Aviso, Cartao, Titulo } from "@/components/ui";
import FormPalavraPasse from "./form";

export default async function PaginaConta() {
  const u = await exigirUtilizador();
  return (
    <main className="mx-auto max-w-md p-6">
      <Link href="/" className="mb-4 inline-block text-sm text-slate-600 hover:underline">← Voltar</Link>
      <Titulo sub={`Utilizador: ${u.login}`}>A minha conta</Titulo>
      {u.deveMudarPalavraPasse && <div className="mb-4"><Aviso tipo="info">Tem de definir uma nova palavra-passe antes de continuar.</Aviso></div>}
      <Cartao titulo="Alterar palavra-passe"><FormPalavraPasse /></Cartao>
    </main>
  );
}
