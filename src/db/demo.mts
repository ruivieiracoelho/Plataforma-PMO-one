// Dados fictícios de demonstração: portfolio "DEMO" com projetos e tudo à volta.
// Idempotente: não faz nada se o portfolio DEMO já existir. Não toca noutros projetos.
// Utilizadores fictícios ficam INATIVOS (não entram na plataforma); servem só para papéis e atribuições.
// Uso: npm run db:demo   (ou no build da Vercel com SEED_DEMO=1)
// Remover: apagar os projetos do portfolio DEMO e os registos marcados "[DEMO]".
import { randomBytes } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "../db/index";
import { hashPalavraPasse } from "../lib/senha";
import { criarProjeto } from "../lib/nucleo";
import { FASES, distribuirFases, type Fase } from "../lib/dominio";

const D = "[DEMO]";
const HOJE = "2026-12-16";
const dia = (iso: string, n: number) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const seg = (iso: string) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
let semente = 42;
const rnd = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T,>(xs: readonly T[]) => xs[int(0, xs.length - 1)];

async function main() {
  const [ja] = await db.select().from(schema.portfolios).where(eq(schema.portfolios.nome, "DEMO"));
  if (ja) { console.log("Portfolio DEMO já existe; nada a fazer."); return; }
  const [admin] = await db.select().from(schema.utilizadores).where(eq(schema.utilizadores.login, "admin"));
  if (!admin) throw new Error("Falta o utilizador admin.");

  // ---------- Pessoas fictícias (inativas) ----------
  const hash = await hashPalavraPasse(randomBytes(24).toString("base64url"));
  const pessoas = [
    ["demo.pmo", "Demo Helena (PMO)", "pmo"], ["demo.gp1", "Demo Gestor Alfa", "utilizador"], ["demo.gp2", "Demo Gestora Beta", "utilizador"],
    ["demo.gp3", "Demo Gestor Gama", "utilizador"], ["demo.sponsor1", "Demo Sponsor Delta", "utilizador"], ["demo.sponsor2", "Demo Sponsor Épsilon", "utilizador"],
    ["demo.owner1", "Demo Owner Zeta", "utilizador"], ["demo.owner2", "Demo Owner Eta", "utilizador"], ["demo.membro1", "Demo Analista Teta", "utilizador"],
    ["demo.membro2", "Demo Analista Iota", "utilizador"], ["demo.membro3", "Demo Técnico Kapa", "utilizador"], ["demo.leitor", "Demo Leitor Lambda", "leitor"],
  ] as const;
  const U: Record<string, string> = {};
  for (const [login, nome, papelGlobal] of pessoas) {
    const [r] = await db.insert(schema.utilizadores).values({ login, nome, papelGlobal, hashPalavraPasse: hash, ativo: false, deveMudarPalavraPasse: true })
      .onConflictDoNothing().returning();
    U[login] = r?.id ?? (await db.select().from(schema.utilizadores).where(eq(schema.utilizadores.login, login)))[0].id;
  }

  // ---------- Portfolio, programas, objetivos ----------
  const [pf] = await db.insert(schema.portfolios).values({ nome: "DEMO", descricao: `${D} Dados fictícios para demonstração. Pode ser apagado.`, responsavelId: U["demo.pmo"] }).returning();
  const [prDig] = await db.insert(schema.programas).values({ portfolioId: pf.id, nome: `${D} Transformação Digital`, gestorId: U["demo.gp1"] }).returning();
  const [prOp] = await db.insert(schema.programas).values({ portfolioId: pf.id, nome: `${D} Eficiência Operacional`, gestorId: U["demo.gp2"] }).returning();
  const objs = await db.insert(schema.objetivosEstrategicos).values([
    { nome: `${D} Reduzir custos operacionais em 10%`, periodo: "2026-2028" },
    { nome: `${D} Digitalizar processos de cliente`, periodo: "2026-2028" },
    { nome: `${D} Cumprir novas obrigações regulatórias`, periodo: "2027" },
  ]).returning();
  const criterios = await db.select().from(schema.criteriosScoring).where(eq(schema.criteriosScoring.ativo, true));

  // ---------- Equipas e recursos ----------
  const [eqTI] = await db.insert(schema.equipas).values({ nome: `${D} Sistemas de Informação`, responsavelId: U["demo.gp1"] }).returning();
  const [eqNeg] = await db.insert(schema.equipas).values({ nome: `${D} Operações`, responsavelId: U["demo.owner1"] }).returning();
  const defsRec = [
    ["Demo Gestor Alfa", "Gestor de Projeto", eqTI.id, U["demo.gp1"], "Gestão de projeto", 100, 65, false],
    ["Demo Gestora Beta", "Gestor de Projeto", eqTI.id, U["demo.gp2"], "Gestão de projeto, Agile", 100, 65, false],
    ["Demo Gestor Gama", "Gestor de Projeto", eqNeg.id, U["demo.gp3"], "Gestão de projeto", 80, 60, false],
    ["Demo Analista Teta", "Analista Funcional", eqTI.id, U["demo.membro1"], "ERP, Processos", 80, 55, false],
    ["Demo Analista Iota", "Analista Funcional", eqTI.id, U["demo.membro2"], "CRM, Dados", 70, 55, false],
    ["Demo Técnico Kapa", "Programador", eqTI.id, U["demo.membro3"], "Integração, APIs", 100, 50, false],
    ["Demo Programadora Mu", "Programador", eqTI.id, null, "Java, Integração", 100, 50, false],
    ["Demo Key User Nu", "Key User", eqNeg.id, null, "Faturação, Testes de aceitação", 30, 40, false],
    ["Demo Key User Xi", "Key User", eqNeg.id, null, "Logística, Testes de aceitação", 30, 40, false],
    ["Demo Consultor Ómicron", "Analista Funcional", null, null, "ERP", 100, 95, true],
    ["Demo Arquiteta Pi", "Arquiteto", eqTI.id, null, "Arquitetura, Segurança", 60, 75, false],
  ] as const;
  const R: Record<string, typeof schema.recursos.$inferSelect> = {};
  for (const [nome, perfil, equipaId, utilizadorId, competencias, pct, rate, externo] of defsRec) {
    const [r] = await db.insert(schema.recursos).values({ nome, perfil, equipaId, utilizadorId, competencias, percentProjetos: pct, rate: String(rate), externo }).returning();
    R[nome] = r;
  }
  const rl = Object.values(R);
  await db.insert(schema.ausencias).values([
    { recursoId: R["Demo Analista Teta"].id, tipo: "ferias", inicio: "2026-12-21", fim: "2027-01-01", descricao: `${D} Férias de Natal` },
    { recursoId: R["Demo Técnico Kapa"].id, tipo: "ferias", inicio: "2027-02-15", fim: "2027-02-19", descricao: `${D} Férias` },
    { recursoId: R["Demo Key User Nu"].id, tipo: "bau", inicio: "2027-01-01", fim: "2027-01-31", horasDia: "3", descricao: `${D} Fecho de ano` },
    { recursoId: R["Demo Gestora Beta"].id, tipo: "formacao", inicio: "2027-01-18", fim: "2027-01-20", descricao: `${D} Formação PMP` },
    { recursoId: R["Demo Analista Iota"].id, tipo: "ausencia", inicio: "2027-03-08", fim: "2027-03-09", descricao: `${D} Ausência` },
  ]);

  // ---------- Projetos ----------
  type Def = { nome: string; pr: string | null; ini: string; fim: string; fase: Fase; estado: "rascunho" | "ativo" | "suspenso" | "encerrado"; rag: "verde" | "ambar" | "vermelho"; gp: string; sp: string; ow: string; conf?: boolean; met?: "waterfall" | "scrum" | "kanban" };
  const defs: Def[] = [
    { nome: "Demo Portal de Clientes 2.0", pr: prDig.id, ini: "2026-02-02", fim: "2027-06-30", fase: "EXECUTE", estado: "ativo", rag: "ambar", gp: "demo.gp1", sp: "demo.sponsor1", ow: "demo.owner1" },
    { nome: "Demo Migração ERP Financeiro", pr: prDig.id, ini: "2026-05-04", fim: "2027-12-17", fase: "PLAN", estado: "ativo", rag: "verde", gp: "demo.gp2", sp: "demo.sponsor1", ow: "demo.owner2" },
    { nome: "Demo App Móvel de Equipas de Campo", pr: prDig.id, ini: "2026-09-01", fim: "2027-05-28", fase: "START", estado: "ativo", rag: "verde", gp: "demo.gp1", sp: "demo.sponsor2", ow: "demo.owner1", met: "scrum" },
    { nome: "Demo Faturação Eletrónica B2G", pr: prOp.id, ini: "2026-01-05", fim: "2027-02-26", fase: "DELIVER", estado: "ativo", rag: "vermelho", gp: "demo.gp3", sp: "demo.sponsor2", ow: "demo.owner2" },
    { nome: "Demo Otimização de Rotas Logísticas", pr: prOp.id, ini: "2025-10-01", fim: "2026-11-30", fase: "FINISH", estado: "ativo", rag: "verde", gp: "demo.gp3", sp: "demo.sponsor2", ow: "demo.owner1" },
    { nome: "Demo Data Warehouse Comercial", pr: null, ini: "2025-03-03", fim: "2026-07-31", fase: "FINISH", estado: "encerrado", rag: "verde", gp: "demo.gp2", sp: "demo.sponsor1", ow: "demo.owner2" },
    { nome: "Demo Reorganização Jurídica (confidencial)", pr: null, ini: "2026-10-01", fim: "2027-09-30", fase: "PLAN", estado: "ativo", rag: "ambar", gp: "demo.gp2", sp: "demo.sponsor1", ow: "demo.owner2", conf: true },
    { nome: "Demo Novo CRM de Vendas", pr: prDig.id, ini: "2027-03-01", fim: "2027-12-31", fase: "START", estado: "rascunho", rag: "verde", gp: "demo.gp1", sp: "demo.sponsor1", ow: "demo.owner1" },
    { nome: "Demo Automação de Armazém", pr: prOp.id, ini: "2026-04-01", fim: "2027-04-30", fase: "EXECUTE", estado: "suspenso", rag: "vermelho", gp: "demo.gp3", sp: "demo.sponsor2", ow: "demo.owner1" },
  ];
  const P: { d: Def; p: typeof schema.projetos.$inferSelect; fases: (typeof schema.fases.$inferSelect)[] }[] = [];
  const RACI = ["Aprovar âmbito", "Levantamento de requisitos", "Desenho da solução", "Desenvolvimento", "Testes de aceitação", "Formação", "Go-live"];

  for (const d of defs) {
    const p = await criarProjeto({ ...(await db.select().from(schema.utilizadores).where(eq(schema.utilizadores.id, admin.id)))[0] }, {
      nome: d.nome, descricao: `${D} Projeto fictício de demonstração.`, portfolioId: pf.id, programaId: d.pr, metodologia: d.met ?? "waterfall",
      confidencial: !!d.conf, inicioPrevisto: d.ini, fimPrevisto: d.fim, gestorId: U[d.gp], ownerId: U[d.ow], sponsorId: U[d.sp],
    });
    const id = p.id;
    await db.update(schema.projetos).set({ estado: d.estado, faseAtual: d.fase, rag: d.rag }).where(eq(schema.projetos.id, id));
    await db.insert(schema.membrosProjeto).values([
      { projetoId: id, utilizadorId: U["demo.membro1"], papel: "membro" }, { projetoId: id, utilizadorId: U["demo.membro3"], papel: "membro" },
      { projetoId: id, utilizadorId: U["demo.pmo"], papel: "steering" },
    ]);
    const fases = await db.select().from(schema.fases).where(eq(schema.fases.projetoId, id));
    const iAtual = FASES.indexOf(d.fase);
    const datas = distribuirFases(d.ini, d.fim);
    for (const f of fases) {
      const i = FASES.indexOf(f.tipo);
      const encerrado = d.estado === "encerrado";
      const passada = i < iAtual || encerrado;
      await db.update(schema.fases).set({
        inicioReal: i <= iAtual || encerrado ? dia(datas[i].inicio, int(0, 10)) : null,
        fimReal: passada ? dia(datas[i].fim, int(-5, 25)) : null,
      }).where(eq(schema.fases.id, f.id));
      const [g] = await db.select().from(schema.gates).where(eq(schema.gates.faseId, f.id));
      if (passada) {
        await db.update(schema.gates).set({ estado: i === 1 ? "aprovado_condicoes" : "aprovado", ronda: 1, pedidoEm: new Date(datas[i].fim), pedidoPor: U[d.gp] }).where(eq(schema.gates.id, g.id));
        for (const papel of g.aprovadoresPapeis) await db.insert(schema.decisoesGate).values({ gateId: g.id, ronda: 1, papel, aprovadorId: papel === "pmo" ? U["demo.pmo"] : U[d.sp], decisao: i === 1 ? "aprovado_condicoes" : "aprovado", comentario: `${D} ${i === 1 ? "Aprovado com condição: rever plano de testes." : "Aprovado."}` });
        await db.update(schema.itensChecklist).set({ completoManual: true, completadoPor: U[d.gp] }).where(eq(schema.itensChecklist.faseId, f.id));
      } else if (i === iAtual && d.nome.includes("Faturação")) {
        await db.update(schema.gates).set({ estado: "pendente", ronda: 1, pedidoEm: new Date(), pedidoPor: U[d.gp] }).where(eq(schema.gates.id, g.id));
      }
    }
    P.push({ d, p: { ...p, estado: d.estado, faseAtual: d.fase }, fases });

    // Charter, stakeholders, RACI
    await db.update(schema.charters).set({
      asIs: "Processo atual manual, com retrabalho e pouca visibilidade para a gestão.", toBe: "Processo digital de ponta a ponta, com dados únicos e indicadores em tempo real.",
      obstaculos: "Disponibilidade dos key users; qualidade dos dados de origem.", riscosPotenciais: "Atrasos de fornecedores; resistência à mudança.",
      macroBeneficios: "Menos esforço manual, menos erros e decisões mais rápidas.",
    }).where(eq(schema.charters.projetoId, id));
    const sh = await db.insert(schema.stakeholders).values([
      { projetoId: id, nome: "Demo Sponsor", organizacao: "Administração", tipo: "interno", poder: 5, interesse: 4, utilizadorId: U[d.sp] },
      { projetoId: id, nome: "Demo Owner", organizacao: "Direção de Negócio", tipo: "interno", poder: 4, interesse: 5, utilizadorId: U[d.ow] },
      { projetoId: id, nome: "Demo Gestor de Projeto", organizacao: "PMO", tipo: "interno", poder: 3, interesse: 5, utilizadorId: U[d.gp] },
      { projetoId: id, nome: "Demo Equipa de TI", organizacao: "Sistemas de Informação", tipo: "interno", poder: 3, interesse: 3 },
      { projetoId: id, nome: "Demo Fornecedor XPTO", organizacao: "XPTO Consultoria (fictícia)", tipo: "externo", poder: 2, interesse: 4 },
      { projetoId: id, nome: "Demo Utilizadores finais", organizacao: "Operações", tipo: "interno", poder: 1, interesse: 4 },
    ]).returning();
    for (const [o, descricao] of RACI.entries()) {
      const [a] = await db.insert(schema.atividadesRaci).values({ projetoId: id, descricao, ordem: o }).returning();
      const accountable = o === 0 ? sh[0] : o < 4 ? sh[2] : sh[1];
      const letras: { s: (typeof sh)[number]; l: "R" | "A" | "C" | "I" }[] = [{ s: accountable, l: "A" }, { s: o < 4 ? sh[3] : sh[5], l: "R" }, { s: sh[4], l: "C" }, { s: sh[0] === accountable ? sh[1] : sh[0], l: "I" }];
      await db.insert(schema.atribuicoesRaci).values(letras.map((x) => ({ atividadeId: a.id, stakeholderId: x.s.id, letra: x.l })));
    }
    // DRN e requisitos
    await db.insert(schema.drns).values({ projetoId: id, visaoGlobal: "Substituir o processo atual por uma solução integrada.", inclusoes: "Processos core; migração de dados ativos; formação.",
      pressupostos: "Key users disponíveis 30% do tempo.", preRequisitos: "Licenças adquiridas antes do PLAN.", condicionantes: "Go-live fora do fecho de mês.",
      exclusoes: "Dados históricos com mais de 5 anos.", impactosPositivos: "Menos erros e mais rapidez.", impactosNegativos: "Curva de aprendizagem nos primeiros meses." });
    const reqs = ["Autenticação única para todos os utilizadores", "Migração dos dados ativos", "Relatórios de gestão mensais", "Integração com o ERP", "Exportação para Excel", "Aplicação disponível em dispositivos móveis"];
    await db.insert(schema.requisitos).values(reqs.map((descricao, i) => ({ projetoId: id, numero: i + 1, descricao, tipo: i === 5 ? "nao_funcional" : "funcional", prioridade: i < 4 ? "mandatorio" : "nice_to_have", origem: pick(["Workshop", "Entrevista", "Regulamento"]), estado: iAtual > 0 ? "aprovado" : "proposto" })));
    // Alinhamento e pontuações
    await db.insert(schema.projetoObjetivos).values(objs.slice(0, int(1, 3)).map((o) => ({ projetoId: id, objetivoId: o.id })));
    if (criterios.length) await db.insert(schema.pontuacoes).values(criterios.map((c) => ({ projetoId: id, criterioId: c.id, valor: int(1, 5) })));
    // Benefícios
    const anual = int(4, 30) * 10000;
    const [b1] = await db.insert(schema.beneficios).values({ projetoId: id, descricao: "Redução de custos operacionais", tipo: "financeiro", natureza: "quantitativo", logicaCalculo: "Horas poupadas x custo/hora", valorPrevisto: String(anual), unidade: "EUR/ano", responsavel: "Demo Owner", dataPrevista: dia(d.fim, 180) }).returning();
    await db.insert(schema.beneficios).values([
      { projetoId: id, descricao: "Redução do tempo de resposta ao cliente", tipo: "eficiencia", natureza: "quantitativo", valorPrevisto: String(int(10, 40)), unidade: "%", responsavel: "Demo Owner", dataPrevista: dia(d.fim, 90) },
      { projetoId: id, descricao: "Maior satisfação dos utilizadores", tipo: "satisfacao", natureza: "qualitativo", responsavel: "Demo Owner" },
    ]);
    if (d.fase === "FINISH") await db.insert(schema.medicoesBeneficio).values([{ beneficioId: b1.id, data: dia(d.fim, 10), valorReal: String(Math.round(anual * 0.4)), nota: `${D} Primeira medição` }]);
    // WBS
    const wbs: [string, string, boolean, number][] = [["1", "Gestão do projeto", false, 160], ["1.1", "Kick-off", true, 8], ["2", "Análise", false, 240], ["2.1", "Levantamento de requisitos", false, 120], ["2.2", "Desenho da solução", false, 120],
      ["3", "Construção", false, 600], ["3.1", "Desenvolvimento", false, 480], ["3.2", "Integrações", false, 120], ["4", "Testes e aceitação", false, 200], ["4.1", "Testes de aceitação concluídos", true, 0], ["5", "Go-live", true, 16]];
    const tid = new Map<string, string>();
    const dur = (new Date(d.fim).getTime() - new Date(d.ini).getTime()) / 86400000;
    for (const [k, [cod, nome, marco, h]] of wbs.entries()) {
      const ini = dia(d.ini, Math.round((dur * k) / wbs.length)), fim = marco ? ini : dia(d.ini, Math.round((dur * (k + 2)) / wbs.length));
      const progresso = fim < HOJE ? 100 : ini < HOJE ? int(20, 80) : 0;
      const [t] = await db.insert(schema.tarefas).values({ projetoId: id, paiId: cod.includes(".") ? tid.get(cod.split(".")[0]) ?? null : null, codigoWbs: cod, nome, marco, esforcoHoras: String(h), inicio: ini, fim, progresso, responsavel: pick(["Demo Gestor Alfa", "Demo Analista Teta", "Demo Técnico Kapa"]) }).returning();
      tid.set(cod, t.id);
    }
    if (iAtual >= 1) {
      const ts = await db.select().from(schema.tarefas).where(eq(schema.tarefas.projetoId, id));
      await db.insert(schema.baselines).values({ projetoId: id, nome: "Baseline inicial", ativa: true, autorId: U[d.gp], snapshot: { tarefas: ts.map((t) => ({ codigoWbs: t.codigoWbs, nome: t.nome, inicio: t.inicio, fim: t.fim })), fimPrevisto: d.fim } });
    }
    // Comunicação
    await db.insert(schema.planoComunicacao).values([
      { projetoId: id, destinatario: "Steering Committee", conteudo: "PDS e decisões pendentes", frequencia: "Mensal", canal: "Reunião", responsavel: "Demo Gestor", nivelDetalhe: "Executivo" },
      { projetoId: id, destinatario: "Equipa do projeto", conteudo: "Ponto de situação semanal", frequencia: "Semanal", canal: "Teams", responsavel: "Demo Gestor", nivelDetalhe: "Detalhado" },
      { projetoId: id, destinatario: "Utilizadores finais", conteudo: "Novidades e formação", frequencia: "Por marco", canal: "E-mail", responsavel: "Demo Owner", nivelDetalhe: "Resumo" },
    ]);
    // Riscos e registos
    await db.insert(schema.riscos).values([
      { projetoId: id, descricao: "Indisponibilidade de key users nos testes", probabilidade: int(2, 5), impacto: int(3, 5), mitigacao: "Reservar janelas críticas com antecedência", responsavel: "Demo Gestor" },
      { projetoId: id, descricao: "Qualidade dos dados a migrar", probabilidade: int(2, 4), impacto: int(2, 5), mitigacao: "Limpeza de dados antecipada", responsavel: "Demo Analista" },
      { projetoId: id, descricao: "Atraso do fornecedor", probabilidade: int(1, 4), impacto: int(2, 4), mitigacao: "Penalizações em contrato", responsavel: "Demo Gestor", estado: pick(["aberto", "em_curso", "fechado"] as const) },
    ]);
    await db.insert(schema.registos).values([
      { projetoId: id, tipo: "issue" as const, descricao: "Ambiente de testes indisponível", responsavelId: U["demo.membro3"], dataLimite: dia(HOJE, int(-10, 15)), estado: pick(["aberto", "em_curso"] as const) },
      { projetoId: id, tipo: "decisao" as const, descricao: "Adiar módulo de relatórios para a fase 2", responsavelId: U[d.sp], estado: "fechado" as const, fechadoEm: new Date() },
      { projetoId: id, tipo: "acao" as const, descricao: "Enviar plano de formação aos key users", responsavelId: U["demo.membro1"], dataLimite: dia(HOJE, int(-5, 20)), estado: "aberto" as const },
      { projetoId: id, tipo: "acao" as const, descricao: "Validar mapeamento de dados", responsavelId: U["demo.membro2"], dataLimite: dia(HOJE, int(-20, -1)), estado: "fechado" as const, fechadoEm: new Date() },
    ]);
    // PDS (a cada 14 dias desde o início da execução)
    if (iAtual >= 2 || d.estado === "encerrado") {
      const ini = datas[2].inicio, fimP = d.estado === "encerrado" || iAtual === 4 ? datas[3].fim : HOJE;
      for (let x = ini, n = 0; x <= fimP && n < 8; x = dia(x, 14), n++) {
        const r = n < 5 ? "verde" : d.rag;
        await db.insert(schema.pds).values({ projetoId: id, data: x, porque: "Acompanhamento quinzenal.", quem: "Demo Gestor", como: "Reunião com a equipa", feito: `Sprint ${n + 1} concluído.`, proximosPassos: `Sprint ${n + 2}.`, ragGlobal: r, ragAmbito: "verde", ragPrazo: r, ragCusto: n % 3 === 2 ? "ambar" : "verde", submetido: true, autorId: U[d.gp] });
      }
    }
    // Change requests
    if (iAtual >= 2) await db.insert(schema.changeRequests).values([
      { projetoId: id, numero: 1, descricao: "Acrescentar integração com sistema de pagamentos", justificacao: "Pedido do negócio", impactoAmbito: "Novo interface", impactoDias: 20, impactoCusto: "15000", estado: "aprovado", decididoPor: U[d.sp], decididoEm: new Date() },
      { projetoId: id, numero: 2, descricao: "Retirar migração de histórico", justificacao: "Reduzir risco", impactoDias: -10, impactoCusto: "-5000", estado: "em_analise" },
    ]);
    // Finanças
    const linhas = [
      { categoria: "interno", natureza: "capex", descricao: "Equipa interna (análise e testes)", horas: String(int(400, 1500)), rate: "55" },
      { categoria: "fornecedor", natureza: "capex", descricao: "Implementação", fornecedor: "XPTO Consultoria (fictícia)", orcado: String(int(5, 30) * 10000) },
      { categoria: "fornecedor", natureza: "opex", descricao: "Licenças anuais", fornecedor: "Software Exemplo Lda (fictícia)", orcado: String(int(1, 6) * 10000) },
      { categoria: "outro", natureza: "opex", descricao: "Formação", orcado: String(int(2, 8) * 1000) },
    ];
    const prog = d.estado === "encerrado" || iAtual === 4 ? 1 : iAtual / 5;
    for (const l of linhas) {
      const orcado = l.horas ? Number(l.horas) * Number(l.rate) : Number(l.orcado);
      const real = Math.round(orcado * prog * (0.8 + rnd() * 0.4));
      const previsao = Math.round(orcado * (d.rag === "vermelho" ? 1.2 : d.rag === "ambar" ? 1.07 : 1));
      await db.insert(schema.linhasCusto).values({ projetoId: id, ...l, orcado: String(orcado), real: String(real), previsao: String(previsao) });
    }
    if (iAtual >= 2 || d.estado === "encerrado") {
      const tot = (await db.select().from(schema.linhasCusto).where(eq(schema.linhasCusto.projetoId, id))).reduce((s, l) => s + Number(l.orcado), 0);
      await db.insert(schema.orcamentos).values({ projetoId: id, aprovado: true, valorAprovado: String(tot), aprovadoPor: U[d.sp], aprovadoEm: new Date(datas[1].fim), horizonteAnos: 3 });
    }
    // Deliverables, atividades, documentos
    await db.insert(schema.deliverables).values(["Solução em produção", "Manual de utilizador", "Dados migrados"].map((nome, i) => ({ projetoId: id, nome, aceite: iAtual >= 4 || d.estado === "encerrado" || (iAtual === 3 && i === 1), aceitePor: iAtual >= 3 ? U[d.ow] : null, aceiteEm: iAtual >= 3 ? new Date() : null })));
    await db.insert(schema.atividades).values([
      { projetoId: id, tipo: "levantamento", subtipo: "Workshop", titulo: "Workshop de processos AS IS", data: dia(datas[0].inicio, 10), participantes: "Key users", responsavel: "Demo Analista Teta", estado: "concluido", resultado: "12 processos mapeados" },
      { projetoId: id, tipo: "reuniao", subtipo: "Kick-off", titulo: "Reunião de kick-off", data: dia(datas[1].inicio, 5), participantes: "Equipa e stakeholders", responsavel: "Demo Gestor", estado: iAtual >= 1 ? "concluido" : "planeado" },
      { projetoId: id, tipo: "reuniao", subtipo: "Steering", titulo: "Steering mensal", data: dia(HOJE, 14), participantes: "Steering Committee", responsavel: "Demo Gestor", estado: "planeado" },
      { projetoId: id, tipo: "teste", subtipo: "UAT", titulo: "Teste ponta a ponta do processo principal", data: datas[3].inicio, participantes: "Demo Key User Nu", responsavel: "Demo Analista Iota", estado: iAtual >= 4 ? "concluido" : iAtual === 3 ? "em_curso" : "planeado", resultado: iAtual >= 4 ? "Aprovado" : null },
      { projetoId: id, tipo: "formacao", subtipo: "Presencial", titulo: "Formação de utilizadores finais", data: dia(datas[3].inicio, 20), participantes: "Utilizadores de Operações", responsavel: "Demo Owner", estado: iAtual >= 4 ? "concluido" : "planeado" },
      ...(iAtual >= 3 ? [{ projetoId: id, tipo: "hypercare" as const, subtipo: "Incidência", titulo: "Erro na exportação de faturas", data: dia(datas[3].fim, 3), participantes: "Demo Key User Xi", responsavel: "Demo Técnico Kapa", estado: "concluido" as const, resultado: "Corrigido em 2 dias" }] : []),
    ]);
    const base = `https://exemplo.sharepoint.com/sites/demo/${p.codigo}`;
    await db.insert(schema.documentos).values([
      { projetoId: id, fase: "START", tipo: "CHR", nome: `${p.codigo}_CHR_${d.nome.replace(/\W+/g, "")}_v1.docx`, ligacao: `${base}/charter.docx`, versao: "1.0", autorId: U[d.gp] },
      { projetoId: id, fase: "START", tipo: "DRN", nome: `${p.codigo}_DRN_v2.docx`, ligacao: `${base}/drn.docx`, versao: "2.0", autorId: U[d.gp] },
      ...(iAtual >= 1 ? [{ projetoId: id, fase: "PLAN" as const, tipo: "PLN", nome: `${p.codigo}_PLN_v1.xlsx`, ligacao: `${base}/plano.xlsx`, versao: "1.0", autorId: U[d.gp] }] : []),
    ]);
    // Encerramento e lições
    if (iAtual === 4 || d.estado === "encerrado") {
      await db.insert(schema.encerramentos).values({ projetoId: id, signoffPor: d.estado === "encerrado" ? U[d.ow] : null, signoffEm: d.estado === "encerrado" ? new Date(d.fim) : null,
        notaSignoff: d.estado === "encerrado" ? "Aceite pelo Owner." : null, retroAmbito: "Âmbito cumprido com 2 CR aprovados.", retroGeral: "Boa colaboração; testes começaram tarde.",
        handover: "Passagem à equipa de suporte com manual e 4 semanas de hypercare.", comunicacaoFecho: "O projeto foi concluído com sucesso. Obrigado a todos." });
      await db.insert(schema.licoesAprendidas).values([
        { projetoId: id, categoria: "Planeamento", oQueCorreu: "Testes de aceitação começaram tarde por falta de key users.", recomendacao: "Reservar key users logo no PLAN.", etiquetas: "testes, recursos", autorId: U[d.gp] },
        { projetoId: id, categoria: "Fornecedores", oQueCorreu: "Contrato sem penalizações por atraso.", recomendacao: "Incluir SLA e penalizações.", etiquetas: "procurement", autorId: U[d.gp] },
      ]);
    }
    // Alocações
    if (d.estado !== "encerrado") {
      const fx = (t: Fase) => datas[FASES.indexOf(t)];
      const al: (typeof schema.alocacoes.$inferInsert)[] = [
        { projetoId: id, fase: null, recursoId: rl.find((r) => r.utilizadorId === U[d.gp])?.id ?? null, perfil: "Gestor de Projeto", inicio: d.ini, fim: d.fim, percentagem: int(30, 60) },
        { projetoId: id, fase: "PLAN", recursoId: pick([R["Demo Analista Teta"], R["Demo Analista Iota"]]).id, perfil: "Analista Funcional", inicio: fx("PLAN").inicio, fim: fx("PLAN").fim, percentagem: int(30, 60) },
        { projetoId: id, fase: "EXECUTE", recursoId: pick([R["Demo Técnico Kapa"], R["Demo Programadora Mu"]]).id, perfil: "Programador", inicio: fx("EXECUTE").inicio, fim: fx("EXECUTE").fim, percentagem: int(40, 80) },
        { projetoId: id, fase: "EXECUTE", recursoId: rnd() > 0.5 ? R["Demo Arquiteta Pi"].id : null, perfil: "Arquiteto", inicio: fx("EXECUTE").inicio, fim: fx("EXECUTE").fim, percentagem: 20 },
        { projetoId: id, fase: "DELIVER", recursoId: null, perfil: "Key User", inicio: fx("DELIVER").inicio, fim: fx("DELIVER").fim, percentagem: 50, nota: "Testes de aceitação" },
      ];
      await db.insert(schema.alocacoes).values(al.filter((a) => a.recursoId !== undefined));
    }
  }

  // ---------- Dependências entre projetos DEMO ----------
  const pid = (n: string) => P.find((x) => x.d.nome.includes(n))!.p.id;
  await db.insert(schema.dependencias).values([
    { origemId: pid("Migração ERP"), destinoId: pid("Faturação"), tipo: "fim_inicio", descricao: `${D} A faturação depende do novo ERP` },
    { origemId: pid("Portal de Clientes"), destinoId: pid("App Móvel"), tipo: "inicio_inicio", descricao: `${D} Partilham a camada de APIs` },
  ]);
  // ---------- Pedidos de projeto (intake) ----------
  await db.insert(schema.pedidosIntake).values([
    { titulo: `${D} Assinatura digital de contratos`, problema: "Contratos em papel demoram 2 semanas a assinar.", objetivo: "Assinar em 1 dia.", area: "Jurídico", urgencia: 4, requerenteId: U["demo.owner2"], estado: "submetido" as const },
    { titulo: `${D} Dashboard de energia por instalação`, problema: "Sem visibilidade do consumo.", objetivo: "Reduzir consumo 5%.", area: "Operações", urgencia: 3, requerenteId: U["demo.owner1"], estado: "em_triagem" as const },
    { titulo: `${D} Chatbot de apoio interno`, problema: "Muitos pedidos repetidos ao suporte.", objetivo: "Reduzir pedidos em 30%.", area: "TI", urgencia: 2, requerenteId: U["demo.membro2"], estado: "rejeitado" as const, notaTriagem: "Sem orçamento este ano." },
    { titulo: `${D} Novo CRM de Vendas`, problema: "CRM atual sem suporte.", objetivo: "Plataforma suportada e integrada.", area: "Comercial", urgencia: 5, requerenteId: U["demo.sponsor1"], estado: "aceite" as const, projetoId: pid("Novo CRM") },
  ]);
  // ---------- Reservas, timesheets ----------
  await db.insert(schema.reservas).values([
    { projetoId: pid("Faturação"), equipaId: eqNeg.id, recursoId: R["Demo Key User Nu"].id, inicio: "2027-01-11", fim: "2027-01-22", motivo: "Testes de aceitação", estado: "confirmada", pedidoPor: U["demo.gp3"], decididoPor: U["demo.owner1"], decididoEm: new Date() },
    { projetoId: pid("Portal de Clientes"), equipaId: eqTI.id, inicio: "2027-03-01", fim: "2027-03-12", motivo: "Go-live e hypercare", estado: "pendente", pedidoPor: U["demo.gp1"] },
    { projetoId: pid("Migração ERP"), equipaId: eqNeg.id, inicio: "2027-12-27", fim: "2027-12-31", motivo: "Corte de dados no fecho de ano", estado: "recusada", pedidoPor: U["demo.gp2"], decididoPor: U["demo.owner1"], decididoEm: new Date(), comentario: "Fecho de ano: equipa indisponível." },
  ]);
  const al = await db.select().from(schema.alocacoes).where(inArray(schema.alocacoes.projetoId, P.map((x) => x.p.id)));
  const horas: (typeof schema.horas.$inferInsert)[] = [];
  for (let s = seg(dia(HOJE, -42)); s < seg(HOJE); s = dia(s, 7)) {
    const vistos = new Set<string>();
    for (const a of al) {
      if (!a.recursoId || a.inicio > dia(s, 4) || a.fim < s) continue;
      const k = `${a.recursoId}|${a.projetoId}`; if (vistos.has(k)) continue; vistos.add(k);
      horas.push({ recursoId: a.recursoId, projetoId: a.projetoId, semana: s, horas: String(Math.round((40 * a.percentagem) / 100 * (0.7 + rnd() * 0.6))) });
    }
  }
  if (horas.length) await db.insert(schema.horas).values(horas);
  // ---------- Procurement ----------
  const [proc] = await db.insert(schema.procurements).values({ projetoId: pid("Migração ERP"), titulo: `${D} Integrador ERP`, estado: "avaliacao", prazoRespostas: "2026-12-30" }).returning();
  const forns = await db.insert(schema.procFornecedores).values([
    { procurementId: proc.id, nome: "Alfa Integração (fictícia)", contacto: "comercial@alfa.exemplo", valorProposta: "245000" },
    { procurementId: proc.id, nome: "Beta Sistemas (fictícia)", contacto: "propostas@beta.exemplo", valorProposta: "198000" },
    { procurementId: proc.id, nome: "Gama Consulting (fictícia)", contacto: "rfp@gama.exemplo", valorProposta: "276000" },
  ]).returning();
  const preqs = await db.insert(schema.procRequisitos).values(["Migração de dados financeiros", "Integração bancária", "Relatórios SAF-T", "Suporte 24x7 no go-live", "Formação de key users", "Dashboards de tesouraria"]
    .map((descricao, i) => ({ procurementId: proc.id, numero: i + 1, descricao, mandatorio: i < 4 }))).returning();
  const tipos = ["ootb", "configuracao", "customizacao", "terceiros", "nao_cumpre"] as const;
  await db.insert(schema.procRespostas).values(preqs.flatMap((r, i) => forns.map((f, j) => ({ requisitoId: r.id, fornecedorId: f.id, resposta: tipos[(i + j * 2) % (j === 1 && i === 2 ? 5 : 4)] }))));
  // ---------- Cenário what-if ----------
  const [cen] = await db.insert(schema.cenarios).values({ nome: `${D} Corte de 15% no orçamento 2027`, descricao: "Adiar o CRM e cancelar a automação de armazém.", criadoPor: admin.id }).returning();
  await db.insert(schema.cenarioDecisoes).values([
    { cenarioId: cen.id, projetoId: pid("Novo CRM"), decisao: "adiar", dias: 180 },
    { cenarioId: cen.id, projetoId: pid("Automação de Armazém"), decisao: "cancelar", dias: 0 },
  ]);
  // ---------- Modelo de projeto ----------
  const { capturarModelo } = await import("../lib/modelos");
  await db.insert(schema.modelosProjeto).values({ nome: `${D} Implementação de sistema`, descricao: "Criado a partir do Portal de Clientes 2.0", metodologia: "waterfall", conteudo: await capturarModelo(db, pid("Portal de Clientes")) }).onConflictDoNothing();
  // ---------- Notificações ao admin ----------
  await db.insert(schema.notificacoes).values([
    { utilizadorId: admin.id, mensagem: `${D} Gate DELIVER pendente de aprovação: ${P.find((x) => x.d.nome.includes("Faturação"))!.p.codigo}`, ligacao: `/projetos/${pid("Faturação")}/ciclo` },
    { utilizadorId: admin.id, mensagem: `${D} Pedido de reserva de janela crítica (Go-live e hypercare)`, ligacao: "/capacidade/janelas" },
    { utilizadorId: admin.id, mensagem: `${D} Novo pedido de projeto: Assinatura digital de contratos`, ligacao: "/intake" },
  ]);
  await db.insert(schema.registoAuditoria).values({ entidade: "demo", entidadeId: pf.id, acao: "criar_dados_demo", utilizadorId: admin.id, depois: { projetos: P.length } });
  console.log(`Dados DEMO criados: ${P.length} projetos no portfolio DEMO.`);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
