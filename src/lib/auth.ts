import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt } from "drizzle-orm";
import { db, schema } from "@/db";

const COOKIE = "ppm_sessao";
const DURACAO_MS = 8 * 60 * 60 * 1000; // [Pressuposto] 8 h (RNF-S3)
export const MAX_TENTATIVAS = 5;
export const BLOQUEIO_MS = 15 * 60 * 1000;
export const MIN_PALAVRA_PASSE = 12;

export type Utilizador = typeof schema.utilizadores.$inferSelect;

export { hashPalavraPasse, verificarPalavraPasse } from "./senha";

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function criarSessao(utilizadorId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiraEm = new Date(Date.now() + DURACAO_MS);
  await db.insert(schema.sessoes).values({ id: hashToken(token), utilizadorId, expiraEm });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiraEm,
  });
}

export async function terminarSessao() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(schema.sessoes).where(eq(schema.sessoes.id, hashToken(token)));
  jar.delete(COOKIE);
}

/** Utilizador da sessão atual, ou null. Memorizado por pedido. */
export const obterUtilizador = cache(async (): Promise<Utilizador | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [linha] = await db
    .select({ u: schema.utilizadores })
    .from(schema.sessoes)
    .innerJoin(schema.utilizadores, eq(schema.sessoes.utilizadorId, schema.utilizadores.id))
    .where(and(eq(schema.sessoes.id, hashToken(token)), gt(schema.sessoes.expiraEm, new Date())))
    .limit(1);
  if (!linha || !linha.u.ativo) return null;
  return linha.u;
});

/** Exige sessão; redireciona para /login se não houver. */
export async function exigirUtilizador(): Promise<Utilizador> {
  const u = await obterUtilizador();
  if (!u) redirect("/login");
  return u;
}
