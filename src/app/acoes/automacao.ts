"use server";
import { db, schema } from "@/db";
import { exigirUtilizador } from "@/lib/auth";
import { auditar, exigirGlobal } from "@/lib/servico";
import { executar, ErroValidacao } from "@/lib/acao";
import { CAMPOS_LIMIARES, LIMIARES, validarLimiares, type Limiares } from "@/lib/saude";
import { CHAVE_LIMIARES, lerLimiares } from "@/lib/configuracao";
import { CHAVE_ALERTAS_ATIVOS, executarAlertas, lerAlertasAtivos } from "@/lib/alertas-servidor";
import { REGRAS_ALERTA } from "@/lib/alertas";

const R = "/admin/automacao";

async function guardarConfig(chave: string, valor: unknown, userId: string) {
  await db.insert(schema.configuracoes).values({ chave, valor, atualizadoPor: userId })
    .onConflictDoUpdate({ target: schema.configuracoes.chave, set: { valor, atualizadoPor: userId, atualizadoEm: new Date() } });
}

export async function guardarLimiares(fd: FormData) {
  await executar(R, async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "configurar");
    const antes = await lerLimiares();
    const novo = { ...LIMIARES } as Limiares;
    for (const c of CAMPOS_LIMIARES) {
      const bruto = String(fd.get(c.chave) ?? "").replace(",", ".");
      const v = Number(bruto);
      if (!bruto || !Number.isFinite(v) || v < c.min || v > c.max) throw new ErroValidacao(`Valor inválido em "${c.rotulo}" (entre ${c.min} e ${c.max}).`);
      novo[c.chave] = v;
    }
    const erros = validarLimiares(novo);
    if (erros.length) throw new ErroValidacao(erros.join(" "));
    await guardarConfig(CHAVE_LIMIARES, novo, u.id);
    await auditar(db, u, { entidade: "configuracao", entidadeId: CHAVE_LIMIARES, acao: "atualizar", antes, depois: novo });
    return "Limiares guardados. A saúde calculada passa a usá-los.";
  });
}

export async function reporLimiares() {
  await executar(R, async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "configurar");
    const antes = await lerLimiares();
    await guardarConfig(CHAVE_LIMIARES, LIMIARES, u.id);
    await auditar(db, u, { entidade: "configuracao", entidadeId: CHAVE_LIMIARES, acao: "repor", antes, depois: LIMIARES });
    return "Limiares repostos nos valores por omissão.";
  });
}

export async function guardarAlertasAtivos(fd: FormData) {
  await executar(R, async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "configurar");
    const antes = [...(await lerAlertasAtivos())];
    const ativos = REGRAS_ALERTA.map((r) => r.tipo).filter((t) => fd.get(`alerta:${t}`) === "on");
    await guardarConfig(CHAVE_ALERTAS_ATIVOS, ativos, u.id);
    await auditar(db, u, { entidade: "configuracao", entidadeId: CHAVE_ALERTAS_ATIVOS, acao: "atualizar", antes, depois: ativos });
    return "Regras de alerta guardadas.";
  });
}

export async function gerarAlertasAgora() {
  await executar(R, async () => {
    const u = await exigirUtilizador();
    exigirGlobal(u, "configurar");
    const r = await executarAlertas(true);
    await auditar(db, u, { entidade: "configuracao", entidadeId: "alertas", acao: "executar", depois: r });
    return `Alertas gerados: ${r.criados} notificação(ões) nova(s). As repetidas não são criadas outra vez.`;
  });
}
