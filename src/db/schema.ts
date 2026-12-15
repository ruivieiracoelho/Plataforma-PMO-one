import {
  pgTable,
  uuid,
  text,
  timestamp,
  boolean,
  integer,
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
  criadoEm: timestamp("criado_em", { withTimezone: true }).defaultNow().notNull(),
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

