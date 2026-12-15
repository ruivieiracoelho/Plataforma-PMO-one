"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import {
  criarSessao, terminarSessao, verificarPalavraPasse, hashPalavraPasse, exigirUtilizador,
  MAX_TENTATIVAS, BLOQUEIO_MS, MIN_PALAVRA_PASSE,
} from "@/lib/auth";
import { auditar } from "@/lib/nucleo";

const HASH_FALSO = hashPalavraPasse("palavra-passe-inexistente");

export type EstadoForm = { erro?: string; ok?: string } | undefined;

export async function entrar(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const login = String(fd.get("login") ?? "").trim().toLowerCase();
  const pw = String(fd.get("palavraPasse") ?? "");
  const generico = { erro: "Credenciais inválidas." };
  if (!login || !pw) return generico;
  const [u] = await db.select().from(schema.utilizadores).where(eq(schema.utilizadores.login, login));
  if (!u || !u.ativo) {
    await verificarPalavraPasse(pw, await HASH_FALSO); // tempo semelhante para não revelar utilizadores
    return generico;
  }
  if (u.bloqueadoAte && u.bloqueadoAte > new Date()) {
    return { erro: "Conta temporariamente bloqueada por tentativas falhadas. Tente mais tarde." };
  }
  if (!(await verificarPalavraPasse(pw, u.hashPalavraPasse))) {
    const n = u.tentativasFalhadas + 1;
    await db.update(schema.utilizadores).set({
      tentativasFalhadas: n >= MAX_TENTATIVAS ? 0 : n,
      bloqueadoAte: n >= MAX_TENTATIVAS ? new Date(Date.now() + BLOQUEIO_MS) : null,
    }).where(eq(schema.utilizadores.id, u.id));
    return generico;
  }
  await db.update(schema.utilizadores).set({ tentativasFalhadas: 0, bloqueadoAte: null }).where(eq(schema.utilizadores.id, u.id));
  await criarSessao(u.id);
  await auditar(db, u, { entidade: "sessao", entidadeId: u.id, acao: "login" });
  redirect(u.deveMudarPalavraPasse ? "/conta" : "/");
}

export async function sair() {
  await terminarSessao();
  redirect("/login");
}

const esquemaPw = z.object({
  atual: z.string().min(1, "Indique a palavra-passe atual."),
  nova: z.string().min(MIN_PALAVRA_PASSE, `A nova palavra-passe tem de ter pelo menos ${MIN_PALAVRA_PASSE} caracteres.`),
  confirmar: z.string(),
}).refine((d) => d.nova === d.confirmar, { message: "A confirmação não coincide.", path: ["confirmar"] });

export async function mudarPalavraPasse(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const u = await exigirUtilizador();
  const r = esquemaPw.safeParse(Object.fromEntries(fd));
  if (!r.success) return { erro: r.error.issues[0].message };
  if (!(await verificarPalavraPasse(r.data.atual, u.hashPalavraPasse))) return { erro: "A palavra-passe atual está errada." };
  if (r.data.atual === r.data.nova) return { erro: "A nova palavra-passe tem de ser diferente da atual." };
  await db.update(schema.utilizadores).set({
    hashPalavraPasse: await hashPalavraPasse(r.data.nova), deveMudarPalavraPasse: false, atualizadoEm: new Date(),
  }).where(eq(schema.utilizadores.id, u.id));
  await auditar(db, u, { entidade: "utilizador", entidadeId: u.id, acao: "mudar_palavra_passe" });
  return { ok: "Palavra-passe alterada." };
}
