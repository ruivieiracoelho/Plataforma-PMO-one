import { Aviso } from "./ui";

export default async function Mensagens({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const erro = typeof sp.erro === "string" ? sp.erro : null;
  const ok = typeof sp.ok === "string" ? sp.ok : null;
  if (!erro && !ok) return null;
  return <div className="mb-4">{erro ? <Aviso>{erro}</Aviso> : <Aviso tipo="ok">{ok}</Aviso>}</div>;
}
