CREATE TYPE "public"."decisao_gate" AS ENUM('aprovado', 'aprovado_condicoes', 'rejeitado');--> statement-breakpoint
CREATE TYPE "public"."estado_gate" AS ENUM('nao_iniciado', 'pendente', 'aprovado', 'aprovado_condicoes', 'rejeitado');--> statement-breakpoint
CREATE TYPE "public"."estado_projeto" AS ENUM('rascunho', 'ativo', 'suspenso', 'cancelado', 'encerrado');--> statement-breakpoint
CREATE TYPE "public"."estado_registo" AS ENUM('aberto', 'em_curso', 'fechado');--> statement-breakpoint
CREATE TYPE "public"."letra_raci" AS ENUM('R', 'A', 'C', 'I');--> statement-breakpoint
CREATE TYPE "public"."metodologia" AS ENUM('waterfall', 'scrum', 'kanban');--> statement-breakpoint
CREATE TYPE "public"."papel_global" AS ENUM('admin', 'pmo', 'utilizador', 'leitor');--> statement-breakpoint
CREATE TYPE "public"."papel_projeto" AS ENUM('gestor', 'owner', 'sponsor', 'membro', 'steering');--> statement-breakpoint
CREATE TYPE "public"."rag" AS ENUM('verde', 'ambar', 'vermelho');--> statement-breakpoint
CREATE TYPE "public"."tipo_fase" AS ENUM('START', 'PLAN', 'EXECUTE', 'DELIVER', 'FINISH');--> statement-breakpoint
CREATE TYPE "public"."tipo_registo" AS ENUM('issue', 'decisao', 'acao');--> statement-breakpoint
CREATE TABLE "atividades_raci" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"descricao" text NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "atribuicoes_raci" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"atividade_id" uuid NOT NULL,
	"stakeholder_id" uuid NOT NULL,
	"letra" "letra_raci" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "charters" (
	"projeto_id" uuid PRIMARY KEY NOT NULL,
	"as_is" text,
	"to_be" text,
	"obstaculos" text,
	"riscos_potenciais" text,
	"macro_beneficios" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "decisoes_gate" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gate_id" uuid NOT NULL,
	"ronda" integer DEFAULT 1 NOT NULL,
	"papel" text NOT NULL,
	"aprovador_id" uuid NOT NULL,
	"decisao" "decisao_gate" NOT NULL,
	"comentario" text,
	"data" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"tipo" "tipo_fase" NOT NULL,
	"ordem" integer NOT NULL,
	"inicio_previsto" date,
	"fim_previsto" date,
	"inicio_real" date,
	"fim_real" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "gates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fase_id" uuid NOT NULL,
	"estado" "estado_gate" DEFAULT 'nao_iniciado' NOT NULL,
	"aprovadores_papeis" jsonb NOT NULL,
	"pedido_em" timestamp with time zone,
	"pedido_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "itens_checklist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fase_id" uuid NOT NULL,
	"chave" text,
	"descricao" text NOT NULL,
	"obrigatorio" boolean DEFAULT true NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"completo_manual" boolean DEFAULT false NOT NULL,
	"completado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "membros_projeto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"utilizador_id" uuid NOT NULL,
	"papel" "papel_projeto" NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "modelo_checklist" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fase" "tipo_fase" NOT NULL,
	"chave" text,
	"descricao" text NOT NULL,
	"obrigatorio" boolean DEFAULT true NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notificacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"utilizador_id" uuid NOT NULL,
	"mensagem" text NOT NULL,
	"ligacao" text,
	"lida" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"data" date NOT NULL,
	"porque" text,
	"quem" text,
	"como" text,
	"feito" text,
	"proximos_passos" text,
	"rag_global" "rag" NOT NULL,
	"rag_ambito" "rag" NOT NULL,
	"rag_prazo" "rag" NOT NULL,
	"rag_custo" "rag" NOT NULL,
	"submetido" boolean DEFAULT false NOT NULL,
	"autor_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "portfolios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"descricao" text,
	"responsavel_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "programas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"portfolio_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"descricao" text,
	"gestor_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projetos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero" integer NOT NULL,
	"codigo" text NOT NULL,
	"nome" text NOT NULL,
	"descricao" text,
	"portfolio_id" uuid NOT NULL,
	"programa_id" uuid,
	"metodologia" "metodologia" DEFAULT 'waterfall' NOT NULL,
	"estado" "estado_projeto" DEFAULT 'rascunho' NOT NULL,
	"fase_atual" "tipo_fase" DEFAULT 'START' NOT NULL,
	"confidencial" boolean DEFAULT false NOT NULL,
	"inicio_previsto" date,
	"fim_previsto" date,
	"rag" "rag",
	"arquivado" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "registo_auditoria" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entidade" text NOT NULL,
	"entidade_id" text NOT NULL,
	"projeto_id" uuid,
	"acao" text NOT NULL,
	"antes" jsonb,
	"depois" jsonb,
	"utilizador_id" uuid,
	"data" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "registos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"tipo" "tipo_registo" NOT NULL,
	"descricao" text NOT NULL,
	"responsavel_id" uuid,
	"responsavel_texto" text,
	"data_limite" date,
	"estado" "estado_registo" DEFAULT 'aberto' NOT NULL,
	"fechado_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "riscos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"descricao" text NOT NULL,
	"probabilidade" integer NOT NULL,
	"impacto" integer NOT NULL,
	"mitigacao" text,
	"responsavel" text,
	"estado" "estado_registo" DEFAULT 'aberto' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sequencias" (
	"nome" text PRIMARY KEY NOT NULL,
	"valor" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessoes" (
	"id" text PRIMARY KEY NOT NULL,
	"utilizador_id" uuid NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stakeholders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"organizacao" text,
	"tipo" text NOT NULL,
	"poder" integer NOT NULL,
	"interesse" integer NOT NULL,
	"utilizador_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "utilizadores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"login" text NOT NULL,
	"nome" text NOT NULL,
	"hash_palavra_passe" text NOT NULL,
	"papel_global" "papel_global" DEFAULT 'utilizador' NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"deve_mudar_palavra_passe" boolean DEFAULT true NOT NULL,
	"tentativas_falhadas" integer DEFAULT 0 NOT NULL,
	"bloqueado_ate" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "atividades_raci" ADD CONSTRAINT "atividades_raci_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atribuicoes_raci" ADD CONSTRAINT "atribuicoes_raci_atividade_id_atividades_raci_id_fk" FOREIGN KEY ("atividade_id") REFERENCES "public"."atividades_raci"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "atribuicoes_raci" ADD CONSTRAINT "atribuicoes_raci_stakeholder_id_stakeholders_id_fk" FOREIGN KEY ("stakeholder_id") REFERENCES "public"."stakeholders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "charters" ADD CONSTRAINT "charters_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "decisoes_gate" ADD CONSTRAINT "decisoes_gate_gate_id_gates_id_fk" FOREIGN KEY ("gate_id") REFERENCES "public"."gates"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "decisoes_gate" ADD CONSTRAINT "decisoes_gate_aprovador_id_utilizadores_id_fk" FOREIGN KEY ("aprovador_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fases" ADD CONSTRAINT "fases_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gates" ADD CONSTRAINT "gates_fase_id_fases_id_fk" FOREIGN KEY ("fase_id") REFERENCES "public"."fases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gates" ADD CONSTRAINT "gates_pedido_por_utilizadores_id_fk" FOREIGN KEY ("pedido_por") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "itens_checklist" ADD CONSTRAINT "itens_checklist_fase_id_fases_id_fk" FOREIGN KEY ("fase_id") REFERENCES "public"."fases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "itens_checklist" ADD CONSTRAINT "itens_checklist_completado_por_utilizadores_id_fk" FOREIGN KEY ("completado_por") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membros_projeto" ADD CONSTRAINT "membros_projeto_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "membros_projeto" ADD CONSTRAINT "membros_projeto_utilizador_id_utilizadores_id_fk" FOREIGN KEY ("utilizador_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_utilizador_id_utilizadores_id_fk" FOREIGN KEY ("utilizador_id") REFERENCES "public"."utilizadores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pds" ADD CONSTRAINT "pds_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pds" ADD CONSTRAINT "pds_autor_id_utilizadores_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "portfolios" ADD CONSTRAINT "portfolios_responsavel_id_utilizadores_id_fk" FOREIGN KEY ("responsavel_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programas" ADD CONSTRAINT "programas_portfolio_id_portfolios_id_fk" FOREIGN KEY ("portfolio_id") REFERENCES "public"."portfolios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "programas" ADD CONSTRAINT "programas_gestor_id_utilizadores_id_fk" FOREIGN KEY ("gestor_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projetos" ADD CONSTRAINT "projetos_portfolio_id_portfolios_id_fk" FOREIGN KEY ("portfolio_id") REFERENCES "public"."portfolios"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projetos" ADD CONSTRAINT "projetos_programa_id_programas_id_fk" FOREIGN KEY ("programa_id") REFERENCES "public"."programas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registo_auditoria" ADD CONSTRAINT "registo_auditoria_utilizador_id_utilizadores_id_fk" FOREIGN KEY ("utilizador_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registos" ADD CONSTRAINT "registos_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "registos" ADD CONSTRAINT "registos_responsavel_id_utilizadores_id_fk" FOREIGN KEY ("responsavel_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "riscos" ADD CONSTRAINT "riscos_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_utilizador_id_utilizadores_id_fk" FOREIGN KEY ("utilizador_id") REFERENCES "public"."utilizadores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stakeholders" ADD CONSTRAINT "stakeholders_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stakeholders" ADD CONSTRAINT "stakeholders_utilizador_id_utilizadores_id_fk" FOREIGN KEY ("utilizador_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "raci_uq" ON "atribuicoes_raci" USING btree ("atividade_id","stakeholder_id");--> statement-breakpoint
CREATE UNIQUE INDEX "fases_uq" ON "fases" USING btree ("projeto_id","tipo");--> statement-breakpoint
CREATE UNIQUE INDEX "gates_fase_uq" ON "gates" USING btree ("fase_id");--> statement-breakpoint
CREATE UNIQUE INDEX "membros_uq" ON "membros_projeto" USING btree ("projeto_id","utilizador_id","papel");--> statement-breakpoint
CREATE UNIQUE INDEX "projetos_numero_uq" ON "projetos" USING btree ("numero");--> statement-breakpoint
CREATE UNIQUE INDEX "projetos_codigo_uq" ON "projetos" USING btree ("codigo");--> statement-breakpoint
CREATE INDEX "auditoria_projeto_idx" ON "registo_auditoria" USING btree ("projeto_id");--> statement-breakpoint
CREATE INDEX "auditoria_entidade_idx" ON "registo_auditoria" USING btree ("entidade","entidade_id");--> statement-breakpoint
CREATE UNIQUE INDEX "utilizadores_login_uq" ON "utilizadores" USING btree ("login");