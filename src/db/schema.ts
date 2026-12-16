import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
  numeric,
  date,
  jsonb,
  pgEnum,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

// ---------- Enums ----------
export const papelGlobal = pgEnum("papel_global", ["admin", "pmo", "utilizador", "leitor"]);
export const papelProjeto = pgEnum("papel_projeto", ["gestor", "owner", "sponsor", "membro", "steering"]);
export const tipoFase = pgEnum("tipo_fase", ["START", "PLAN", "EXECUTE", "DELIVER", "FINISH"]);
export const estadoProjeto = pgEnum("estado_projeto", ["rascunho", "ativo", "suspenso", "cancelado", "encerrado"]);
export const metodologia = pgEnum("metodologia", ["waterfall", "scrum", "kanban"]);
export const estadoGate = pgEnum("estado_gate", ["nao_iniciado", "pendente", "aprovado", "aprovado_condicoes", "rejeitado"]);
export const decisaoGateEnum = pgEnum("decisao_gate", ["aprovado", "aprovado_condicoes", "rejeitado"]);
export const rag = pgEnum("rag", ["verde", "ambar", "vermelho"]);
export const tipoRegisto = pgEnum("tipo_registo", ["issue", "decisao", "acao"]);
export const estadoRegisto = pgEnum("estado_registo", ["aberto", "em_curso", "fechado"]);
export const letraRaci = pgEnum("letra_raci", ["R", "A", "C", "I"]);

const auditoria = {
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).defaultNow().notNull(),
};

// ---------- Utilizadores e sessões ----------
export const utilizadores = pgTable("utilizadores", {
  id: uuid("id").primaryKey().defaultRandom(),
  login: text("login").notNull(),
  nome: text("nome").notNull(),
  hashPalavraPasse: text("hash_palavra_passe").notNull(),
  papelGlobal: papelGlobal("papel_global").notNull().default("utilizador"),
  ativo: boolean("ativo").notNull().default(true),
  deveMudarPalavraPasse: boolean("deve_mudar_palavra_passe").notNull().default(true),
  tentativasFalhadas: integer("tentativas_falhadas").notNull().default(0),
  bloqueadoAte: timestamp("bloqueado_ate", { withTimezone: true }),
  ...auditoria,
}, (t) => [uniqueIndex("utilizadores_login_uq").on(t.login)]);

export const sessoes = pgTable("sessoes", {
  id: text("id").primaryKey(), // hash SHA-256 do token
  utilizadorId: uuid("utilizador_id").notNull().references(() => utilizadores.id, { onDelete: "cascade" }),
  expiraEm: timestamp("expira_em", { withTimezone: true }).notNull(),
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
});

export const registoAuditoria = pgTable("registo_auditoria", {
  id: uuid("id").primaryKey().defaultRandom(),
  entidade: text("entidade").notNull(),
  entidadeId: text("entidade_id").notNull(),
  projetoId: uuid("projeto_id"),
  acao: text("acao").notNull(), // criar | alterar | eliminar | ...
  antes: jsonb("antes"),
  depois: jsonb("depois"),
  utilizadorId: uuid("utilizador_id").references(() => utilizadores.id),
  data: timestamp("data", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("auditoria_projeto_idx").on(t.projetoId), index("auditoria_entidade_idx").on(t.entidade, t.entidadeId)]);

export const notificacoes = pgTable("notificacoes", {
  id: uuid("id").primaryKey().defaultRandom(),
  utilizadorId: uuid("utilizador_id").notNull().references(() => utilizadores.id, { onDelete: "cascade" }),
  mensagem: text("mensagem").notNull(),
  ligacao: text("ligacao"),
  lida: boolean("lida").notNull().default(false),
  /** V3.2 · chave de deduplicação dos alertas automáticos (ex.: "pds-atraso:<projeto>:<semana>"). */
  chave: text("chave"),
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [uniqueIndex("notificacoes_chave_uq").on(t.utilizadorId, t.chave)]);

// ---------- V3.2 · Configuração editável pelo PMO (limiares de saúde, alertas) ----------
export const configuracoes = pgTable("configuracoes", {
  chave: text("chave").primaryKey(),
  valor: jsonb("valor").notNull(),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true }).defaultNow().notNull(),
  atualizadoPor: uuid("atualizado_por").references(() => utilizadores.id),
});

// ---------- Portfolio ----------
export const portfolios = pgTable("portfolios", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  descricao: text("descricao"),
  responsavelId: uuid("responsavel_id").references(() => utilizadores.id),
  ...auditoria,
});

export const programas = pgTable("programas", {
  id: uuid("id").primaryKey().defaultRandom(),
  portfolioId: uuid("portfolio_id").notNull().references(() => portfolios.id),
  nome: text("nome").notNull(),
  descricao: text("descricao"),
  gestorId: uuid("gestor_id").references(() => utilizadores.id),
  ...auditoria,
});

// ---------- Projeto ----------
export const projetos = pgTable("projetos", {
  id: uuid("id").primaryKey().defaultRandom(),
  numero: integer("numero").notNull(),
  codigo: text("codigo").notNull(),
  nome: text("nome").notNull(),
  descricao: text("descricao"),
  portfolioId: uuid("portfolio_id").notNull().references(() => portfolios.id),
  programaId: uuid("programa_id").references(() => programas.id),
  metodologia: metodologia("metodologia").notNull().default("waterfall"),
  estado: estadoProjeto("estado").notNull().default("rascunho"),
  faseAtual: tipoFase("fase_atual").notNull().default("START"),
  confidencial: boolean("confidencial").notNull().default(false),
  inicioPrevisto: date("inicio_previsto"),
  fimPrevisto: date("fim_previsto"),
  rag: rag("rag"),
  arquivado: boolean("arquivado").notNull().default(false),
  ...auditoria,
}, (t) => [uniqueIndex("projetos_numero_uq").on(t.numero), uniqueIndex("projetos_codigo_uq").on(t.codigo)]);

export const membrosProjeto = pgTable("membros_projeto", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  utilizadorId: uuid("utilizador_id").notNull().references(() => utilizadores.id),
  papel: papelProjeto("papel").notNull(),
  ...auditoria,
}, (t) => [uniqueIndex("membros_uq").on(t.projetoId, t.utilizadorId, t.papel)]);

export const fases = pgTable("fases", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  tipo: tipoFase("tipo").notNull(),
  ordem: integer("ordem").notNull(),
  inicioPrevisto: date("inicio_previsto"),
  fimPrevisto: date("fim_previsto"),
  inicioReal: date("inicio_real"),
  fimReal: date("fim_real"),
  ...auditoria,
}, (t) => [uniqueIndex("fases_uq").on(t.projetoId, t.tipo)]);

export const gates = pgTable("gates", {
  id: uuid("id").primaryKey().defaultRandom(),
  faseId: uuid("fase_id").notNull().references(() => fases.id, { onDelete: "cascade" }),
  estado: estadoGate("estado").notNull().default("nao_iniciado"),
  ronda: integer("ronda").notNull().default(0),
  aprovadoresPapeis: jsonb("aprovadores_papeis").$type<string[]>().notNull(), // ex.: ["pmo","sponsor"]
  pedidoEm: timestamp("pedido_em", { withTimezone: true }),
  pedidoPor: uuid("pedido_por").references(() => utilizadores.id),
  ...auditoria,
}, (t) => [uniqueIndex("gates_fase_uq").on(t.faseId)]);

export const decisoesGate = pgTable("decisoes_gate", {
  id: uuid("id").primaryKey().defaultRandom(),
  gateId: uuid("gate_id").notNull().references(() => gates.id, { onDelete: "cascade" }),
  ronda: integer("ronda").notNull().default(1),
  papel: text("papel").notNull(),
  aprovadorId: uuid("aprovador_id").notNull().references(() => utilizadores.id),
  decisao: decisaoGateEnum("decisao").notNull(),
  comentario: text("comentario"),
  data: timestamp("data", { withTimezone: true }).defaultNow().notNull(),
});

export const modeloChecklist = pgTable("modelo_checklist", {
  id: uuid("id").primaryKey().defaultRandom(),
  fase: tipoFase("fase").notNull(),
  chave: text("chave"), // verificação automática, ex.: "charter"
  descricao: text("descricao").notNull(),
  obrigatorio: boolean("obrigatorio").notNull().default(true),
  ordem: integer("ordem").notNull().default(0),
  ativo: boolean("ativo").notNull().default(true),
});

export const itensChecklist = pgTable("itens_checklist", {
  id: uuid("id").primaryKey().defaultRandom(),
  faseId: uuid("fase_id").notNull().references(() => fases.id, { onDelete: "cascade" }),
  chave: text("chave"),
  descricao: text("descricao").notNull(),
  obrigatorio: boolean("obrigatorio").notNull().default(true),
  ordem: integer("ordem").notNull().default(0),
  completoManual: boolean("completo_manual").notNull().default(false),
  completadoPor: uuid("completado_por").references(() => utilizadores.id),
  ...auditoria,
});

// ---------- START ----------
export const charters = pgTable("charters", {
  projetoId: uuid("projeto_id").primaryKey().references(() => projetos.id, { onDelete: "cascade" }),
  asIs: text("as_is"),
  toBe: text("to_be"),
  obstaculos: text("obstaculos"),
  riscosPotenciais: text("riscos_potenciais"),
  macroBeneficios: text("macro_beneficios"),
  ...auditoria,
});

export const stakeholders = pgTable("stakeholders", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  organizacao: text("organizacao"),
  tipo: text("tipo").notNull(),
  poder: integer("poder").notNull(),
  interesse: integer("interesse").notNull(),
  utilizadorId: uuid("utilizador_id").references(() => utilizadores.id),
  ...auditoria,
});

export const atividadesRaci = pgTable("atividades_raci", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  descricao: text("descricao").notNull(),
  ordem: integer("ordem").notNull().default(0),
  fase: tipoFase("fase"),
  ...auditoria,
});

export const atribuicoesRaci = pgTable("atribuicoes_raci", {
  id: uuid("id").primaryKey().defaultRandom(),
  atividadeId: uuid("atividade_id").notNull().references(() => atividadesRaci.id, { onDelete: "cascade" }),
  stakeholderId: uuid("stakeholder_id").notNull().references(() => stakeholders.id, { onDelete: "cascade" }),
  letra: letraRaci("letra").notNull(),
}, (t) => [uniqueIndex("raci_uq").on(t.atividadeId, t.stakeholderId)]);

// ---------- EXECUTE ----------
export const pds = pgTable("pds", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  data: date("data").notNull(),
  porque: text("porque"),
  quem: text("quem"),
  como: text("como"),
  feito: text("feito"),
  proximosPassos: text("proximos_passos"),
  ragGlobal: rag("rag_global").notNull(),
  ragAmbito: rag("rag_ambito").notNull(),
  ragPrazo: rag("rag_prazo").notNull(),
  ragCusto: rag("rag_custo").notNull(),
  submetido: boolean("submetido").notNull().default(false),
  autorId: uuid("autor_id").references(() => utilizadores.id),
  ...auditoria,
});

export const riscos = pgTable("riscos", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  descricao: text("descricao").notNull(),
  probabilidade: integer("probabilidade").notNull(),
  impacto: integer("impacto").notNull(),
  mitigacao: text("mitigacao"),
  responsavel: text("responsavel"),
  estado: estadoRegisto("estado").notNull().default("aberto"),
  ...auditoria,
});

export const registos = pgTable("registos", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  tipo: tipoRegisto("tipo").notNull(),
  descricao: text("descricao").notNull(),
  responsavelId: uuid("responsavel_id").references(() => utilizadores.id),
  responsavelTexto: text("responsavel_texto"),
  dataLimite: date("data_limite"),
  estado: estadoRegisto("estado").notNull().default("aberto"),
  fechadoEm: timestamp("fechado_em", { withTimezone: true }),
  ...auditoria,
});

export const sequencias = pgTable("sequencias", {
  nome: text("nome").primaryKey(),
  valor: integer("valor").notNull(),
});


// =================== V2 ===================
export const estadoIntake = pgEnum("estado_intake", ["submetido", "em_triagem", "aceite", "rejeitado"]);

export const pedidosIntake = pgTable("pedidos_intake", {
  id: uuid("id").primaryKey().defaultRandom(),
  titulo: text("titulo").notNull(),
  problema: text("problema").notNull(),
  objetivo: text("objetivo").notNull(),
  area: text("area"),
  urgencia: integer("urgencia").notNull().default(3),
  requerenteId: uuid("requerente_id").notNull().references(() => utilizadores.id),
  estado: estadoIntake("estado").notNull().default("submetido"),
  notaTriagem: text("nota_triagem"),
  projetoId: uuid("projeto_id").references(() => projetos.id),
  ...auditoria,
});

export const drns = pgTable("drns", {
  projetoId: uuid("projeto_id").primaryKey().references(() => projetos.id, { onDelete: "cascade" }),
  visaoGlobal: text("visao_global"),
  inclusoes: text("inclusoes"),
  pressupostos: text("pressupostos"),
  preRequisitos: text("pre_requisitos"),
  condicionantes: text("condicionantes"),
  exclusoes: text("exclusoes"),
  impactosPositivos: text("impactos_positivos"),
  impactosNegativos: text("impactos_negativos"),
  ...auditoria,
});

export const requisitos = pgTable("requisitos", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  numero: integer("numero").notNull(),
  descricao: text("descricao").notNull(),
  tipo: text("tipo").notNull().default("funcional"),
  prioridade: text("prioridade").notNull().default("mandatorio"), // mandatorio | nice_to_have
  origem: text("origem"),
  estado: text("estado").notNull().default("proposto"), // proposto | aprovado | rejeitado
  ...auditoria,
});

export const objetivosEstrategicos = pgTable("objetivos_estrategicos", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  descricao: text("descricao"),
  periodo: text("periodo"),
  ativo: boolean("ativo").notNull().default(true),
  ...auditoria,
});

export const projetoObjetivos = pgTable("projeto_objetivos", {
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  objetivoId: uuid("objetivo_id").notNull().references(() => objetivosEstrategicos.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("proj_obj_uq").on(t.projetoId, t.objetivoId)]);

export const criteriosScoring = pgTable("criterios_scoring", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  descricao: text("descricao"),
  peso: integer("peso").notNull(), // percentagem
  ativo: boolean("ativo").notNull().default(true),
  ordem: integer("ordem").notNull().default(0),
});

export const pontuacoes = pgTable("pontuacoes", {
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  criterioId: uuid("criterio_id").notNull().references(() => criteriosScoring.id, { onDelete: "cascade" }),
  valor: integer("valor").notNull(), // 0-5
}, (t) => [uniqueIndex("pont_uq").on(t.projetoId, t.criterioId)]);

export const beneficios = pgTable("beneficios", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  descricao: text("descricao").notNull(),
  tipo: text("tipo").notNull(), // financeiro | eficiencia | risco | satisfacao | regulatorio | outro
  natureza: text("natureza").notNull(), // quantitativo | qualitativo
  logicaCalculo: text("logica_calculo"),
  valorPrevisto: numeric("valor_previsto", { precision: 14, scale: 2 }),
  unidade: text("unidade"),
  responsavel: text("responsavel"),
  dataPrevista: date("data_prevista"),
  ...auditoria,
});

export const medicoesBeneficio = pgTable("medicoes_beneficio", {
  id: uuid("id").primaryKey().defaultRandom(),
  beneficioId: uuid("beneficio_id").notNull().references(() => beneficios.id, { onDelete: "cascade" }),
  data: date("data").notNull(),
  valorReal: numeric("valor_real", { precision: 14, scale: 2 }).notNull(),
  nota: text("nota"),
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
});

export const tarefas = pgTable("tarefas", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  paiId: uuid("pai_id"),
  codigoWbs: text("codigo_wbs").notNull(),
  nome: text("nome").notNull(),
  responsavel: text("responsavel"),
  inicio: date("inicio"),
  fim: date("fim"),
  esforcoHoras: numeric("esforco_horas", { precision: 10, scale: 1 }),
  progresso: integer("progresso").notNull().default(0),
  marco: boolean("marco").notNull().default(false),
  ...auditoria,
});

// V3.2 · Dependências fim-início entre tarefas da WBS (desenhadas no Gantt).
export const dependenciasTarefa = pgTable("dependencias_tarefa", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  predecessoraId: uuid("predecessora_id").notNull().references(() => tarefas.id, { onDelete: "cascade" }),
  sucessoraId: uuid("sucessora_id").notNull().references(() => tarefas.id, { onDelete: "cascade" }),
  ...auditoria,
}, (t) => [uniqueIndex("dep_tarefa_uq").on(t.predecessoraId, t.sucessoraId), index("dep_tarefa_projeto_idx").on(t.projetoId)]);

export const baselines = pgTable("baselines", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  ativa: boolean("ativa").notNull().default(true),
  snapshot: jsonb("snapshot").notNull(),
  autorId: uuid("autor_id").references(() => utilizadores.id),
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
});

export const changeRequests = pgTable("change_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  numero: integer("numero").notNull(),
  descricao: text("descricao").notNull(),
  justificacao: text("justificacao"),
  impactoAmbito: text("impacto_ambito"),
  impactoDias: integer("impacto_dias").notNull().default(0),
  impactoCusto: numeric("impacto_custo", { precision: 14, scale: 2 }).notNull().default("0"),
  estado: text("estado").notNull().default("registado"), // registado | em_analise | aprovado | rejeitado
  decididoPor: uuid("decidido_por").references(() => utilizadores.id),
  decididoEm: timestamp("decidido_em", { withTimezone: true }),
  ...auditoria,
});

// =================== V3 ===================
export const linhasCusto = pgTable("linhas_custo", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  categoria: text("categoria").notNull(), // interno | fornecedor | outro
  natureza: text("natureza").notNull(), // capex | opex
  descricao: text("descricao").notNull(),
  fornecedor: text("fornecedor"),
  horas: numeric("horas", { precision: 10, scale: 1 }),
  rate: numeric("rate", { precision: 10, scale: 2 }),
  orcado: numeric("orcado", { precision: 14, scale: 2 }).notNull().default("0"),
  real: numeric("real", { precision: 14, scale: 2 }).notNull().default("0"),
  previsao: numeric("previsao", { precision: 14, scale: 2 }).notNull().default("0"),
  ...auditoria,
});

export const orcamentos = pgTable("orcamentos", {
  projetoId: uuid("projeto_id").primaryKey().references(() => projetos.id, { onDelete: "cascade" }),
  aprovado: boolean("aprovado").notNull().default(false),
  valorAprovado: numeric("valor_aprovado", { precision: 14, scale: 2 }),
  aprovadoPor: uuid("aprovado_por").references(() => utilizadores.id),
  aprovadoEm: timestamp("aprovado_em", { withTimezone: true }),
  horizonteAnos: integer("horizonte_anos").notNull().default(3),
});

export const deliverables = pgTable("deliverables", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  aceite: boolean("aceite").notNull().default(false),
  aceitePor: uuid("aceite_por").references(() => utilizadores.id),
  aceiteEm: timestamp("aceite_em", { withTimezone: true }),
  ...auditoria,
});

export const encerramentos = pgTable("encerramentos", {
  projetoId: uuid("projeto_id").primaryKey().references(() => projetos.id, { onDelete: "cascade" }),
  signoffPor: uuid("signoff_por").references(() => utilizadores.id),
  signoffEm: timestamp("signoff_em", { withTimezone: true }),
  notaSignoff: text("nota_signoff"),
  retroAmbito: text("retro_ambito"),
  retroGeral: text("retro_geral"),
  handover: text("handover"),
  comunicacaoFecho: text("comunicacao_fecho"),
  ...auditoria,
});

export const licoesAprendidas = pgTable("licoes_aprendidas", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  categoria: text("categoria").notNull(),
  oQueCorreu: text("o_que_correu").notNull(),
  recomendacao: text("recomendacao").notNull(),
  etiquetas: text("etiquetas"),
  autorId: uuid("autor_id").references(() => utilizadores.id),
  ...auditoria,
});

export const documentos = pgTable("documentos", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  fase: tipoFase("fase"),
  tipo: text("tipo").notNull(),
  nome: text("nome").notNull(),
  ligacao: text("ligacao").notNull(), // URL (SharePoint, OneDrive, etc.)
  versao: text("versao"),
  autorId: uuid("autor_id").references(() => utilizadores.id),
  ...auditoria,
});

export const dependencias = pgTable("dependencias", {
  id: uuid("id").primaryKey().defaultRandom(),
  origemId: uuid("origem_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  destinoId: uuid("destino_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  tipo: text("tipo").notNull().default("fim_inicio"),
  descricao: text("descricao"),
  ...auditoria,
}, (t) => [uniqueIndex("dep_uq").on(t.origemId, t.destinoId)]);

export const planoComunicacao = pgTable("plano_comunicacao", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  destinatario: text("destinatario").notNull(),
  conteudo: text("conteudo").notNull(),
  frequencia: text("frequencia").notNull(),
  canal: text("canal").notNull(),
  responsavel: text("responsavel"),
  nivelDetalhe: text("nivel_detalhe"),
  ...auditoria,
});

// ---------- V4 · Capacidade ----------
export const tipoAusencia = pgEnum("tipo_ausencia", ["ferias", "ausencia", "feriado", "bau", "formacao"]);

export const equipas = pgTable("equipas", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  responsavelId: uuid("responsavel_id").references(() => utilizadores.id),
  ...auditoria,
}, (t) => [uniqueIndex("equipas_nome_uq").on(t.nome)]);

export const recursos = pgTable("recursos", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  utilizadorId: uuid("utilizador_id").references(() => utilizadores.id),
  equipaId: uuid("equipa_id").references(() => equipas.id),
  externo: boolean("externo").notNull().default(false),
  perfil: text("perfil").notNull(), // perfil genérico, ex.: "Analista SAP"
  competencias: text("competencias"), // separadas por vírgula
  rate: numeric("rate", { precision: 10, scale: 2 }),
  horasSemana: numeric("horas_semana", { precision: 5, scale: 1 }).notNull().default("40"),
  percentProjetos: integer("percent_projetos").notNull().default(100),
  ativo: boolean("ativo").notNull().default(true),
  ...auditoria,
});

/** Ausência de um recurso; recursoId nulo = feriado/ausência para todos. horasDia nulo = dia inteiro. */
export const ausencias = pgTable("ausencias", {
  id: uuid("id").primaryKey().defaultRandom(),
  recursoId: uuid("recurso_id").references(() => recursos.id, { onDelete: "cascade" }),
  tipo: tipoAusencia("tipo").notNull(),
  inicio: date("inicio").notNull(),
  fim: date("fim").notNull(),
  horasDia: numeric("horas_dia", { precision: 4, scale: 1 }),
  descricao: text("descricao"),
  ...auditoria,
}, (t) => [index("ausencias_recurso_idx").on(t.recursoId)]);

/** Alocação de procura: por perfil genérico (recursoId nulo) ou por pessoa. */
export const alocacoes = pgTable("alocacoes", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  fase: tipoFase("fase"),
  recursoId: uuid("recurso_id").references(() => recursos.id),
  perfil: text("perfil").notNull(),
  inicio: date("inicio").notNull(),
  fim: date("fim").notNull(),
  percentagem: integer("percentagem").notNull(),
  nota: text("nota"),
  ...auditoria,
}, (t) => [index("alocacoes_projeto_idx").on(t.projetoId), index("alocacoes_recurso_idx").on(t.recursoId)]);

// ---------- V4 · Atividades do projeto (levantamento, reuniões, testes, formação, hypercare) ----------
export const tipoAtividade = pgEnum("tipo_atividade", ["levantamento", "reuniao", "teste", "formacao", "hypercare"]);
export const estadoAtividade = pgEnum("estado_atividade", ["planeado", "em_curso", "concluido", "falhado"]);
export const atividades = pgTable("atividades", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  tipo: tipoAtividade("tipo").notNull(),
  subtipo: text("subtipo"), // ex.: workshop, entrevista; incidência; caso de teste
  titulo: text("titulo").notNull(),
  data: date("data"),
  dataFim: date("data_fim"),
  participantes: text("participantes"), // público-alvo, key users, participantes
  responsavel: text("responsavel"),
  estado: estadoAtividade("estado").notNull().default("planeado"),
  resultado: text("resultado"),
  ...auditoria,
}, (t) => [index("atividades_projeto_idx").on(t.projetoId, t.tipo)]);

// ---------- V5 · Cenários what-if ----------
export const decisaoCenario = pgEnum("decisao_cenario", ["manter", "adiar", "cancelar"]);
export const cenarios = pgTable("cenarios", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  descricao: text("descricao"),
  criadoPor: uuid("criado_por").references(() => utilizadores.id),
  ...auditoria,
});
export const cenarioDecisoes = pgTable("cenario_decisoes", {
  id: uuid("id").primaryKey().defaultRandom(),
  cenarioId: uuid("cenario_id").notNull().references(() => cenarios.id, { onDelete: "cascade" }),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  decisao: decisaoCenario("decisao").notNull().default("manter"),
  dias: integer("dias").notNull().default(0),
}, (t) => [uniqueIndex("cenario_decisoes_uq").on(t.cenarioId, t.projetoId)]);

// ---------- V5 · Reserva de janelas críticas ----------
export const estadoReserva = pgEnum("estado_reserva", ["pendente", "confirmada", "recusada"]);
export const reservas = pgTable("reservas", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  equipaId: uuid("equipa_id").notNull().references(() => equipas.id),
  recursoId: uuid("recurso_id").references(() => recursos.id),
  inicio: date("inicio").notNull(),
  fim: date("fim").notNull(),
  motivo: text("motivo").notNull(), // ex.: testes de aceitação, fecho de mês
  estado: estadoReserva("estado").notNull().default("pendente"),
  pedidoPor: uuid("pedido_por").references(() => utilizadores.id),
  decididoPor: uuid("decidido_por").references(() => utilizadores.id),
  decididoEm: timestamp("decidido_em", { withTimezone: true }),
  comentario: text("comentario"),
  ...auditoria,
});

// ---------- V5 · Timesheets (opcional): horas reais por semana ----------
export const horas = pgTable("horas", {
  id: uuid("id").primaryKey().defaultRandom(),
  recursoId: uuid("recurso_id").notNull().references(() => recursos.id, { onDelete: "cascade" }),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  semana: date("semana").notNull(), // segunda-feira
  horas: numeric("horas", { precision: 5, scale: 1 }).notNull(),
  nota: text("nota"),
  ...auditoria,
}, (t) => [uniqueIndex("horas_uq").on(t.recursoId, t.projetoId, t.semana)]);

// ---------- V5 · Procurement: RFP, fornecedores, respostas e decisão ----------
export const estadoProcurement = pgEnum("estado_procurement", ["preparacao", "rfp_enviado", "avaliacao", "decidido", "cancelado"]);
export const respostaRfp = pgEnum("resposta_rfp", ["ootb", "configuracao", "customizacao", "terceiros", "nao_cumpre"]);
export const procurements = pgTable("procurements", {
  id: uuid("id").primaryKey().defaultRandom(),
  projetoId: uuid("projeto_id").notNull().references(() => projetos.id, { onDelete: "cascade" }),
  titulo: text("titulo").notNull(),
  estado: estadoProcurement("estado").notNull().default("preparacao"),
  prazoRespostas: date("prazo_respostas"),
  fornecedorEscolhidoId: uuid("fornecedor_escolhido_id"),
  justificacao: text("justificacao"),
  ...auditoria,
});
export const procFornecedores = pgTable("proc_fornecedores", {
  id: uuid("id").primaryKey().defaultRandom(),
  procurementId: uuid("procurement_id").notNull().references(() => procurements.id, { onDelete: "cascade" }),
  nome: text("nome").notNull(),
  contacto: text("contacto"),
  valorProposta: numeric("valor_proposta", { precision: 14, scale: 2 }),
  notas: text("notas"),
  ...auditoria,
});
export const procRequisitos = pgTable("proc_requisitos", {
  id: uuid("id").primaryKey().defaultRandom(),
  procurementId: uuid("procurement_id").notNull().references(() => procurements.id, { onDelete: "cascade" }),
  numero: integer("numero").notNull(),
  descricao: text("descricao").notNull(),
  mandatorio: boolean("mandatorio").notNull().default(true),
  ...auditoria,
});
export const procRespostas = pgTable("proc_respostas", {
  id: uuid("id").primaryKey().defaultRandom(),
  requisitoId: uuid("requisito_id").notNull().references(() => procRequisitos.id, { onDelete: "cascade" }),
  fornecedorId: uuid("fornecedor_id").notNull().references(() => procFornecedores.id, { onDelete: "cascade" }),
  resposta: respostaRfp("resposta").notNull(),
}, (t) => [uniqueIndex("proc_respostas_uq").on(t.requisitoId, t.fornecedorId)]);

// ---------- V5 · Modelos de projeto (templates) ----------
export const modelosProjeto = pgTable("modelos_projeto", {
  id: uuid("id").primaryKey().defaultRandom(),
  nome: text("nome").notNull(),
  descricao: text("descricao"),
  metodologia: metodologia("metodologia").notNull().default("waterfall"),
  conteudo: jsonb("conteudo").notNull(), // ver ConteudoModelo em lib/modelos.ts
  ...auditoria,
}, (t) => [uniqueIndex("modelos_projeto_nome_uq").on(t.nome)]);
