"use server";
import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { exigirUtilizador, hashPalavraPasse } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { auditar, exigirGlobal, ErroPermissao } from "@/lib/servico";
import type { EstadoAcao } from "@/components/form-acao";
import { executar, ErroValidacao, obrigatorio, texto } from "@/lib/acao";

const PAPEIS = ["admin", "pmo", "utilizador", "leitor"] as const;
type Papel = (typeof PAPEIS)[number];
const papel = (v: string): Papel => {
  if (!PAPEIS.includes(v as Papel)) throw new ErroValidacao("Papel inválido.");
  return v as Papel;
};
const temporaria = () => randomBytes(9).toString("base64url");
const R = "/admin/utilizadores";

export async function criarUtilizador(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  try {
    const u = await exigirUtilizador();
    exigirGlobal(u, "gerir_utilizadores");
    const login = obrigatorio(fd, "login", "Utilizador").toLowerCase();
    if (!/^[a-z0-9._-]{2,40}$/.test(login)) throw new ErroValidacao("O utilizador só pode ter letras minúsculas, números, ponto, hífen e sublinhado.");
    const [existe] = await db.select({ id: schema.utilizadores.id }).from(schema.utilizadores).where(eq(schema.utilizadores.login, login));
    if (existe) throw new ErroValidacao("Já existe um utilizador com esse login.");
    const pw = temporaria();
    const [novo] = await db.insert(schema.utilizadores).values({
      login, nome: obrigatorio(fd, "nome", "Nome"), papelGlobal: papel(texto(fd, "papel")),
      hashPalavraPasse: await hashPalavraPasse(pw), deveMudarPalavraPasse: true,
    }).returning();
    await auditar(db, u, { entidade: "utilizador", entidadeId: novo.id, acao: "criar", depois: { login, nome: novo.nome, papel: novo.papelGlobal } });
    revalidatePath(R);
    return { ok: `Utilizador "${login}" criado. Palavra-passe temporária: ${pw} (comunique-a por canal seguro; será pedida a alteração no primeiro acesso).` };
  } catch (e) {
    if (e instanceof ErroValidacao || e instanceof ErroPermissao) return { erro: e.message };
    throw e;
  }
}

export async function atualizarUtilizador(fd: FormData) {
  await executar(R, async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "gerir_utilizadores");
    const id = texto(fd, "id");
    const [antes] = await db.select().from(schema.utilizadores).where(eq(schema.utilizadores.id, id));
    if (!antes) throw new ErroValidacao("Utilizador não encontrado.");
    const novoPapel = papel(texto(fd, "papel"));
    const ativo = fd.get("ativo") === "on";
    if (id === u.id && (novoPapel !== "admin" || !ativo)) throw new ErroValidacao("Não pode retirar o seu próprio papel de Administrador nem desativar-se.");
    await db.update(schema.utilizadores).set({ nome: obrigatorio(fd, "nome", "Nome"), papelGlobal: novoPapel, ativo, atualizadoEm: new Date() }).where(eq(schema.utilizadores.id, id));
    if (!ativo) await db.delete(schema.sessoes).where(eq(schema.sessoes.utilizadorId, id));
    await auditar(db, u, { entidade: "utilizador", entidadeId: id, acao: "alterar",
      antes: { nome: antes.nome, papel: antes.papelGlobal, ativo: antes.ativo }, depois: { nome: texto(fd, "nome"), papel: novoPapel, ativo } });
    return "Utilizador atualizado.";
  });
}

export async function reporPalavraPasse(_: EstadoAcao, fd: FormData): Promise<EstadoAcao> {
  const u = await exigirUtilizador();
  if (u.papelGlobal !== "admin") return { erro: "Sem permissão." };
  const id = texto(fd, "id");
  const pw = temporaria();
  await db.update(schema.utilizadores).set({ hashPalavraPasse: await hashPalavraPasse(pw), deveMudarPalavraPasse: true, tentativasFalhadas: 0, bloqueadoAte: null }).where(eq(schema.utilizadores.id, id));
  await db.delete(schema.sessoes).where(eq(schema.sessoes.utilizadorId, id));
  await auditar(db, u, { entidade: "utilizador", entidadeId: id, acao: "repor_palavra_passe" });
  revalidatePath(R);
  return { ok: `Nova palavra-passe temporária: ${pw}` };
}

// ---------- Modelo de checklists (PMO) ----------
const RC = "/admin/checklists";
const FASES_OK = ["START", "PLAN", "EXECUTE", "DELIVER", "FINISH"] as const;

export async function adicionarItemModelo(fd: FormData) {
  await executar(RC, async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "configurar");
    const fase = texto(fd, "fase") as (typeof FASES_OK)[number];
    if (!FASES_OK.includes(fase)) throw new ErroValidacao("Fase inválida.");
    const [i] = await db.insert(schema.modeloChecklist).values({
      fase, descricao: obrigatorio(fd, "descricao", "Descrição"), obrigatorio: fd.get("obrigatorio") === "on", ordem: 1000,
    }).returning();
    await auditar(db, u, { entidade: "modelo_checklist", entidadeId: i.id, acao: "criar", depois: i });
    return "Item adicionado. Aplica-se a projetos criados a partir de agora.";
  });
}

export async function alterarItemModelo(fd: FormData) {
  await executar(RC, async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "configurar");
    const id = texto(fd, "id");
    const novo = { obrigatorio: fd.get("obrigatorio") === "on", ativo: fd.get("ativo") === "on" };
    await db.update(schema.modeloChecklist).set(novo).where(eq(schema.modeloChecklist.id, id));
    await auditar(db, u, { entidade: "modelo_checklist", entidadeId: id, acao: "alterar", depois: novo });
    return "Item atualizado.";
  });
}
