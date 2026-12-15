import "server-only";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ErroPermissao } from "./servico";

/** Volta à página com mensagem de erro (?erro=) ou sucesso (?ok=). */
export function voltar(caminho: string, msg: { erro?: string; ok?: string } = {}): never {
  const q = new URLSearchParams();
  if (msg.erro) q.set("erro", msg.erro);
  if (msg.ok) q.set("ok", msg.ok);
  const [rota, extra] = caminho.split("?");
  const qs = [extra, q.size ? String(q) : ""].filter(Boolean).join("&");
  revalidatePath(rota);
  redirect(qs ? `${rota}?${qs}` : rota);
}

/** Executa a operação; erros de permissão e validação voltam à página com mensagem. */
export async function executar(caminho: string, fn: () => Promise<string | void>) {
  let ok: string | void;
  try {
    ok = await fn();
  } catch (e) {
    if (e instanceof ErroPermissao || e instanceof ErroValidacao) voltar(caminho, { erro: e.message });
    throw e;
  }
  voltar(caminho, ok ? { ok } : {});
}

export class ErroValidacao extends Error {}

export function texto(fd: FormData, k: string): string {
  return String(fd.get(k) ?? "").trim();
}
export function textoOuNull(fd: FormData, k: string): string | null {
  const v = texto(fd, k);
  return v === "" ? null : v;
}
export function inteiro(fd: FormData, k: string, min: number, max: number): number {
  const n = Number(fd.get(k));
  if (!Number.isInteger(n) || n < min || n > max) throw new ErroValidacao(`Valor inválido em "${k}" (${min} a ${max}).`);
  return n;
}
export function obrigatorio(fd: FormData, k: string, rotulo: string): string {
  const v = texto(fd, k);
  if (!v) throw new ErroValidacao(`${rotulo} é obrigatório.`);
  return v;
}
