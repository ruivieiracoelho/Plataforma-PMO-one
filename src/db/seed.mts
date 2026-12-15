// Seed: configuração (checklists), Administrador e, opcionalmente, dados de exemplo.
// Uso: npm run db:seed            -> só configuração + admin
//      npm run db:seed -- --exemplo -> inclui portfolios, utilizadores e projetos de exemplo
import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { db, schema } from "../db/index";
import { hashPalavraPasse } from "../lib/senha";
import { criarProjeto, faseDoProjeto } from "../lib/nucleo";
import { FASES, aprovadoresPorDefeito } from "../lib/dominio";

const exemplo = process.argv.includes("--exemplo");

const CHECKLIST: { fase: (typeof FASES)[number]; chave?: string; descricao: string; obrigatorio: boolean }[] = [
  { fase: "START", chave: "charter", descricao: "Project Charter completo (AS IS, TO BE, BIG PICTURE)", obrigatorio: true },
  { fase: "START", chave: "stakeholders", descricao: "Registo de stakeholders", obrigatorio: true },
  { fase: "START", chave: "equipa", descricao: "Equipa com Gestor, Owner e Sponsor", obrigatorio: true },
  { fase: "START", chave: "raci", descricao: "Matriz RACI válida (um Accountable por atividade)", obrigatorio: true },
  { fase: "START", chave: "drn", descricao: "DRN com âmbito e requisitos", obrigatorio: true },
  { fase: "START", chave: "beneficios", descricao: "Análise de benefícios e viabilidade (ROI)", obrigatorio: true },
  { fase: "START", descricao: "Impactos positivos e negativos", obrigatorio: false },
  { fase: "PLAN", chave: "wbs", descricao: "WBS com pacotes de trabalho", obrigatorio: true },
  { fase: "PLAN", chave: "baseline", descricao: "Calendário guardado como baseline", obrigatorio: true },
  { fase: "PLAN", chave: "orcamento", descricao: "Estimativa total e orçamento aprovado", obrigatorio: true },
  { fase: "PLAN", chave: "comunicacao", descricao: "Plano de comunicação", obrigatorio: true },
  { fase: "PLAN", descricao: "Procurement concluído", obrigatorio: false },
  { fase: "PLAN", descricao: "Kick-off realizado", obrigatorio: false },
  { fase: "EXECUTE", chave: "pds", descricao: "Pelo menos um PDS submetido", obrigatorio: true },
  { fase: "EXECUTE", chave: "cr", descricao: "Change requests decididos", obrigatorio: true },
  { fase: "EXECUTE", descricao: "Riscos revistos", obrigatorio: true },
  { fase: "EXECUTE", descricao: "Testes de aceitação concluídos", obrigatorio: false },
  { fase: "DELIVER", chave: "deliverables", descricao: "Deliverables aceites", obrigatorio: true },
  { fase: "DELIVER", descricao: "Plano de formação executado", obrigatorio: true },
  { fase: "DELIVER", descricao: "Hypercare concluído", obrigatorio: false },
  { fase: "FINISH", chave: "signoff", descricao: "Sign-off do Owner", obrigatorio: true },
  { fase: "FINISH", chave: "retro", descricao: "Retrospetiva (planeado vs real)", obrigatorio: true },
  { fase: "FINISH", chave: "licoes", descricao: "Lições aprendidas registadas", obrigatorio: true },
  { fase: "FINISH", chave: "handover", descricao: "Handover às equipas de suporte", obrigatorio: true },
  { fase: "FINISH", descricao: "Comunicação de fecho", obrigatorio: false },
];

async function main() {
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.modeloChecklist);
  if (n === 0) {
    await db.insert(schema.modeloChecklist).values(CHECKLIST.map((c, i) => ({ ...c, chave: c.chave ?? null, ordem: i })));
    console.log("Checklists configuradas.");
  }

  // Chaves de verificação automática (instalações antigas)
  for (const c of CHECKLIST.filter((x) => x.chave)) {
    await db.update(schema.modeloChecklist).set({ chave: c.chave! }).where(eq(schema.modeloChecklist.descricao, c.descricao));
    await db.update(schema.itensChecklist).set({ chave: c.chave! }).where(eq(schema.itensChecklist.descricao, c.descricao));
  }
  const [{ nc }] = await db.select({ nc: sql<number>`count(*)::int` }).from(schema.criteriosScoring);
  if (nc === 0) {
    const crit: [string, number][] = [["Valor estratégico", 25], ["Benefício", 20], ["ROI", 15], ["Risco (inverso)", 15], ["Urgência", 15], ["Obrigatoriedade regulatória", 10]];
    await db.insert(schema.criteriosScoring).values(crit.map(([nome, peso], i) => ({ nome, peso, ordem: i })));
    console.log("Critérios de scoring por defeito criados.");
  }

  let [admin] = await db.select().from(schema.utilizadores).where(eq(schema.utilizadores.login, "admin"));
  if (!admin) {
    const pw = process.env.SEED_ADMIN_PASSWORD || randomBytes(9).toString("base64url");
    [admin] = await db.insert(schema.utilizadores).values({
      login: "admin", nome: "Administrador", hashPalavraPasse: await hashPalavraPasse(pw),
      papelGlobal: "admin", deveMudarPalavraPasse: true,
    }).returning();
    console.log(process.env.SEED_ADMIN_PASSWORD
      ? "Administrador criado (login: admin) com a palavra-passe de SEED_ADMIN_PASSWORD."
      : `Administrador criado. Login: admin  Palavra-passe temporária: ${pw}`);
  }

  if (!exemplo) return;

  const [{ np }] = await db.select({ np: sql<number>`count(*)::int` }).from(schema.projetos);
  if (np > 0) { console.log("Já existem projetos; dados de exemplo não inseridos."); await exemploCapacidade(); return; }

  const pw = await hashPalavraPasse("Exemplo.2026!");
  const pessoas = [
    { login: "pmo", nome: "Helena Martins (Head of PMO)", papelGlobal: "pmo" as const },
    { login: "ana", nome: "Ana Ribeiro", papelGlobal: "utilizador" as const },
    { login: "bruno", nome: "Bruno Costa", papelGlobal: "utilizador" as const },
    { login: "carla", nome: "Carla Sousa", papelGlobal: "utilizador" as const },
    { login: "diretor", nome: "Duarte Lopes", papelGlobal: "utilizador" as const },
    { login: "leitor", nome: "Leitor Exemplo", papelGlobal: "leitor" as const },
  ];
  const u: Record<string, string> = {};
  for (const p of pessoas) {
    const [r] = await db.insert(schema.utilizadores).values({ ...p, hashPalavraPasse: pw, deveMudarPalavraPasse: false }).returning();
    u[p.login] = r.id;
  }

  const [pfTI] = await db.insert(schema.portfolios).values({ nome: "Sistemas e Tecnologia", responsavelId: u.pmo }).returning();
  const [pfNeg] = await db.insert(schema.portfolios).values({ nome: "Operações e Negócio", responsavelId: u.pmo }).returning();
  const [prERP] = await db.insert(schema.programas).values({ portfolioId: pfTI.id, nome: "Transformação ERP", gestorId: u.ana }).returning();

  const adminU = admin;
  const defs = [
    { nome: "Migração SAP S/4HANA", pf: pfTI.id, pr: prERP.id, ini: "2026-03-02", fim: "2027-09-30", fase: "EXECUTE", g: u.ana, rag: "ambar" },
    { nome: "Integração Faturação Eletrónica", pf: pfTI.id, pr: prERP.id, ini: "2026-09-01", fim: "2027-04-30", fase: "PLAN", g: u.bruno, rag: "verde" },
    { nome: "Portal do Cliente", pf: pfTI.id, pr: null, ini: "2026-01-12", fim: "2026-12-31", fase: "DELIVER", g: u.carla, rag: "verde" },
    { nome: "Data Warehouse Comercial", pf: pfTI.id, pr: null, ini: "2027-01-04", fim: "2027-10-29", fase: "START", g: u.bruno, rag: null },
    { nome: "Otimização de Armazém", pf: pfNeg.id, pr: null, ini: "2026-05-04", fim: "2027-03-31", fase: "EXECUTE", g: u.carla, rag: "vermelho" },
    { nome: "Novo Modelo de Atendimento", pf: pfNeg.id, pr: null, ini: "2025-10-01", fim: "2026-11-30", fase: "FINISH", g: u.ana, rag: "verde" },
  ] as const;

  for (const d of defs) {
    const p = await criarProjeto(adminU, {
      nome: d.nome, portfolioId: d.pf, programaId: d.pr, metodologia: "waterfall", confidencial: false,
      inicioPrevisto: d.ini, fimPrevisto: d.fim, gestorId: d.g, ownerId: u.diretor, sponsorId: u.diretor,
    });
    const iAtual = FASES.indexOf(d.fase);
    for (const [i, tipo] of FASES.entries()) {
      const f = await faseDoProjeto(p.id, tipo);
      if (i < iAtual) {
        // Fase concluída: datas reais ligeiramente desfasadas das previstas
        const desvio = i % 2 === 0 ? 7 : -3;
        const somar = (s: string, dias: number) => new Date(new Date(s + "T00:00:00Z").getTime() + dias * 86_400_000).toISOString().slice(0, 10);
        await db.update(schema.fases).set({ inicioReal: f.inicioPrevisto, fimReal: somar(f.fimPrevisto!, desvio) }).where(eq(schema.fases.id, f.id));
        const [g] = await db.select().from(schema.gates).where(eq(schema.gates.faseId, f.id));
        await db.update(schema.gates).set({ estado: "aprovado", pedidoEm: new Date(), pedidoPor: d.g }).where(eq(schema.gates.id, g.id));
        for (const papel of aprovadoresPorDefeito(tipo)) {
          await db.insert(schema.decisoesGate).values({ gateId: g.id, papel, aprovadorId: papel === "pmo" ? u.pmo : u.diretor, decisao: "aprovado", comentario: "Aprovado (dados de exemplo)" });
        }
      } else if (i === iAtual) {
        await db.update(schema.fases).set({ inicioReal: f.inicioPrevisto }).where(eq(schema.fases.id, f.id));
      }
    }
    await db.update(schema.projetos).set({ faseAtual: d.fase, estado: "ativo", rag: d.rag }).where(eq(schema.projetos.id, p.id));
    await db.update(schema.charters).set({
      asIs: "Processo atual manual e disperso, com retrabalho e pouca visibilidade.",
      toBe: "Processo suportado por sistema, com dados únicos e indicadores de desempenho.",
      obstaculos: "Disponibilidade das equipas de negócio.",
      riscosPotenciais: "Dependência de fornecedor externo.",
      macroBeneficios: "Redução de esforço manual e melhor tomada de decisão.",
    }).where(eq(schema.charters.projetoId, p.id));
    await db.insert(schema.riscos).values([
      { projetoId: p.id, descricao: "Atraso na disponibilização de key users para testes", probabilidade: 4, impacto: 4, mitigacao: "Reservar janelas com antecedência", responsavel: "Gestor de Projeto" },
      { projetoId: p.id, descricao: "Qualidade dos dados a migrar", probabilidade: 3, impacto: 5, mitigacao: "Limpeza de dados antecipada", responsavel: "Owner" },
    ]);
  }
  await exemploCapacidade();
  console.log("Dados de exemplo criados. Utilizadores: pmo, ana, bruno, carla, diretor, leitor · palavra-passe: Exemplo.2026!");
}

await main();
process.exit(0);

/** Dados de exemplo de capacidade (V4): só se ainda não houver recursos. */
async function exemploCapacidade() {
  const [{ nr }] = await db.select({ nr: sql<number>`count(*)::int` }).from(schema.recursos);
  if (nr > 0) return;
  const us = await db.select().from(schema.utilizadores);
  const uid = (l: string) => us.find((x) => x.login === l)?.id ?? null;
  const [ti] = await db.insert(schema.equipas).values({ nome: "Sistemas de Informação", responsavelId: uid("ana") }).returning();
  const [neg] = await db.insert(schema.equipas).values({ nome: "Operações", responsavelId: uid("carla") }).returning();
  const defs = [
    { nome: "Ana Ribeiro", perfil: "Gestor de Projeto", equipaId: ti.id, utilizadorId: uid("ana"), competencias: "Gestão de projeto, SAP", percentProjetos: 100 },
    { nome: "Bruno Costa", perfil: "Gestor de Projeto", equipaId: ti.id, utilizadorId: uid("bruno"), competencias: "Gestão de projeto, Faturação", percentProjetos: 100 },
    { nome: "Rita Almeida", perfil: "Analista SAP", equipaId: ti.id, utilizadorId: null, competencias: "SAP FI, SAP SD", percentProjetos: 80 },
    { nome: "Pedro Nunes", perfil: "Analista SAP", equipaId: ti.id, utilizadorId: null, competencias: "SAP MM", percentProjetos: 60 },
    { nome: "Sofia Matos", perfil: "Programador", equipaId: ti.id, utilizadorId: null, competencias: "Java, Integração", percentProjetos: 100 },
    { nome: "Tiago Reis", perfil: "Key User", equipaId: neg.id, utilizadorId: null, competencias: "Faturação, Testes de aceitação", percentProjetos: 30 },
    { nome: "Consultor Externo SAP", perfil: "Analista SAP", equipaId: null, utilizadorId: null, competencias: "SAP FI", percentProjetos: 100, externo: true },
  ];
  const r: Record<string, string> = {};
  for (const d of defs) { const [x] = await db.insert(schema.recursos).values(d).returning(); r[d.nome] = x.id; }
  await db.insert(schema.ausencias).values([
    { recursoId: null, tipo: "feriado", inicio: "2026-12-25", fim: "2026-12-25", descricao: "Natal" },
    { recursoId: null, tipo: "feriado", inicio: "2027-01-01", fim: "2027-01-01", descricao: "Ano Novo" },
    { recursoId: r["Rita Almeida"], tipo: "ferias", inicio: "2026-12-21", fim: "2027-01-01", descricao: "Férias de Natal" },
    { recursoId: r["Tiago Reis"], tipo: "bau", inicio: "2027-01-01", fim: "2027-01-31", horasDia: "2", descricao: "Fecho de ano" },
  ]);
  const ps = await db.select().from(schema.projetos);
  const pid = (n: string) => ps.find((p) => p.nome === n)?.id;
  const sap = pid("Migração SAP S/4HANA"), fat = pid("Integração Faturação Eletrónica");
  const al = [
    sap && { projetoId: sap, fase: "EXECUTE" as const, recursoId: r["Rita Almeida"], perfil: "Analista SAP", inicio: "2026-11-02", fim: "2027-06-30", percentagem: 70 },
    sap && { projetoId: sap, fase: "EXECUTE" as const, recursoId: r["Pedro Nunes"], perfil: "Analista SAP", inicio: "2026-11-02", fim: "2027-06-30", percentagem: 60 },
    sap && { projetoId: sap, fase: "EXECUTE" as const, recursoId: r["Ana Ribeiro"], perfil: "Gestor de Projeto", inicio: "2026-03-02", fim: "2027-09-30", percentagem: 60 },
    sap && { projetoId: sap, fase: "DELIVER" as const, recursoId: null, perfil: "Key User", inicio: "2027-01-11", fim: "2027-03-31", percentagem: 50, nota: "Testes de aceitação" },
    fat && { projetoId: fat, fase: "PLAN" as const, recursoId: r["Rita Almeida"], perfil: "Analista SAP", inicio: "2026-12-01", fim: "2027-02-28", percentagem: 40 },
    fat && { projetoId: fat, fase: "PLAN" as const, recursoId: r["Bruno Costa"], perfil: "Gestor de Projeto", inicio: "2026-09-01", fim: "2027-04-30", percentagem: 50 },
    fat && { projetoId: fat, fase: "EXECUTE" as const, recursoId: null, perfil: "Programador", inicio: "2027-01-04", fim: "2027-04-30", percentagem: 100 },
  ].filter(Boolean) as (typeof schema.alocacoes.$inferInsert)[];
  if (al.length) await db.insert(schema.alocacoes).values(al);
  console.log("Dados de exemplo de capacidade criados.");
}
