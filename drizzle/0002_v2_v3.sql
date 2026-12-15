CREATE TYPE "public"."estado_intake" AS ENUM('submetido', 'em_triagem', 'aceite', 'rejeitado');--> statement-breakpoint
CREATE TABLE "baselines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"ativa" boolean DEFAULT true NOT NULL,
	"snapshot" jsonb NOT NULL,
	"autor_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "beneficios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"descricao" text NOT NULL,
	"tipo" text NOT NULL,
	"natureza" text NOT NULL,
	"logica_calculo" text,
	"valor_previsto" numeric(14, 2),
	"unidade" text,
	"responsavel" text,
	"data_prevista" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "change_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"descricao" text NOT NULL,
	"justificacao" text,
	"impacto_ambito" text,
	"impacto_dias" integer DEFAULT 0 NOT NULL,
	"impacto_custo" numeric(14, 2) DEFAULT '0' NOT NULL,
	"estado" text DEFAULT 'registado' NOT NULL,
	"decidido_por" uuid,
	"decidido_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "criterios_scoring" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"descricao" text,
	"peso" integer NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"ordem" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deliverables" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"aceite" boolean DEFAULT false NOT NULL,
	"aceite_por" uuid,
	"aceite_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dependencias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"origem_id" uuid NOT NULL,
	"destino_id" uuid NOT NULL,
	"tipo" text DEFAULT 'fim_inicio' NOT NULL,
	"descricao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documentos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"fase" "tipo_fase",
	"tipo" text NOT NULL,
	"nome" text NOT NULL,
	"ligacao" text NOT NULL,
	"versao" text,
	"autor_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "drns" (
	"projeto_id" uuid PRIMARY KEY NOT NULL,
	"visao_global" text,
	"inclusoes" text,
	"pressupostos" text,
	"pre_requisitos" text,
	"condicionantes" text,
	"exclusoes" text,
	"impactos_positivos" text,
	"impactos_negativos" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "encerramentos" (
	"projeto_id" uuid PRIMARY KEY NOT NULL,
	"signoff_por" uuid,
	"signoff_em" timestamp with time zone,
	"nota_signoff" text,
	"retro_ambito" text,
	"retro_geral" text,
	"handover" text,
	"comunicacao_fecho" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "licoes_aprendidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"categoria" text NOT NULL,
	"o_que_correu" text NOT NULL,
	"recomendacao" text NOT NULL,
	"etiquetas" text,
	"autor_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "linhas_custo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"categoria" text NOT NULL,
	"natureza" text NOT NULL,
	"descricao" text NOT NULL,
	"fornecedor" text,
	"horas" numeric(10, 1),
	"rate" numeric(10, 2),
	"orcado" numeric(14, 2) DEFAULT '0' NOT NULL,
	"real" numeric(14, 2) DEFAULT '0' NOT NULL,
	"previsao" numeric(14, 2) DEFAULT '0' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medicoes_beneficio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"beneficio_id" uuid NOT NULL,
	"data" date NOT NULL,
	"valor_real" numeric(14, 2) NOT NULL,
	"nota" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "objetivos_estrategicos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"descricao" text,
	"periodo" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orcamentos" (
	"projeto_id" uuid PRIMARY KEY NOT NULL,
	"aprovado" boolean DEFAULT false NOT NULL,
	"valor_aprovado" numeric(14, 2),
	"aprovado_por" uuid,
	"aprovado_em" timestamp with time zone,
	"horizonte_anos" integer DEFAULT 3 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pedidos_intake" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"titulo" text NOT NULL,
	"problema" text NOT NULL,
	"objetivo" text NOT NULL,
	"area" text,
	"urgencia" integer DEFAULT 3 NOT NULL,
	"requerente_id" uuid NOT NULL,
	"estado" "estado_intake" DEFAULT 'submetido' NOT NULL,
	"nota_triagem" text,
	"projeto_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plano_comunicacao" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"destinatario" text NOT NULL,
	"conteudo" text NOT NULL,
	"frequencia" text NOT NULL,
	"canal" text NOT NULL,
	"responsavel" text,
	"nivel_detalhe" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pontuacoes" (
	"projeto_id" uuid NOT NULL,
	"criterio_id" uuid NOT NULL,
	"valor" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "projeto_objetivos" (
	"projeto_id" uuid NOT NULL,
	"objetivo_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE TABLE "requisitos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"descricao" text NOT NULL,
	"tipo" text DEFAULT 'funcional' NOT NULL,
	"prioridade" text DEFAULT 'mandatorio' NOT NULL,
	"origem" text,
	"estado" text DEFAULT 'proposto' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tarefas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"pai_id" uuid,
	"codigo_wbs" text NOT NULL,
	"nome" text NOT NULL,
	"responsavel" text,
	"inicio" date,
	"fim" date,
	"esforco_horas" numeric(10, 1),
	"progresso" integer DEFAULT 0 NOT NULL,
	"marco" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "baselines" ADD CONSTRAINT "baselines_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "baselines" ADD CONSTRAINT "baselines_autor_id_utilizadores_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "beneficios" ADD CONSTRAINT "beneficios_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "change_requests" ADD CONSTRAINT "change_requests_decidido_por_utilizadores_id_fk" FOREIGN KEY ("decidido_por") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "deliverables" ADD CONSTRAINT "deliverables_aceite_por_utilizadores_id_fk" FOREIGN KEY ("aceite_por") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependencias" ADD CONSTRAINT "dependencias_origem_id_projetos_id_fk" FOREIGN KEY ("origem_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependencias" ADD CONSTRAINT "dependencias_destino_id_projetos_id_fk" FOREIGN KEY ("destino_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documentos" ADD CONSTRAINT "documentos_autor_id_utilizadores_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "drns" ADD CONSTRAINT "drns_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encerramentos" ADD CONSTRAINT "encerramentos_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encerramentos" ADD CONSTRAINT "encerramentos_signoff_por_utilizadores_id_fk" FOREIGN KEY ("signoff_por") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "licoes_aprendidas" ADD CONSTRAINT "licoes_aprendidas_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "licoes_aprendidas" ADD CONSTRAINT "licoes_aprendidas_autor_id_utilizadores_id_fk" FOREIGN KEY ("autor_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "linhas_custo" ADD CONSTRAINT "linhas_custo_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicoes_beneficio" ADD CONSTRAINT "medicoes_beneficio_beneficio_id_beneficios_id_fk" FOREIGN KEY ("beneficio_id") REFERENCES "public"."beneficios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orcamentos" ADD CONSTRAINT "orcamentos_aprovado_por_utilizadores_id_fk" FOREIGN KEY ("aprovado_por") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos_intake" ADD CONSTRAINT "pedidos_intake_requerente_id_utilizadores_id_fk" FOREIGN KEY ("requerente_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pedidos_intake" ADD CONSTRAINT "pedidos_intake_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plano_comunicacao" ADD CONSTRAINT "plano_comunicacao_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pontuacoes" ADD CONSTRAINT "pontuacoes_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pontuacoes" ADD CONSTRAINT "pontuacoes_criterio_id_criterios_scoring_id_fk" FOREIGN KEY ("criterio_id") REFERENCES "public"."criterios_scoring"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projeto_objetivos" ADD CONSTRAINT "projeto_objetivos_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projeto_objetivos" ADD CONSTRAINT "projeto_objetivos_objetivo_id_objetivos_estrategicos_id_fk" FOREIGN KEY ("objetivo_id") REFERENCES "public"."objetivos_estrategicos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requisitos" ADD CONSTRAINT "requisitos_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarefas" ADD CONSTRAINT "tarefas_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dep_uq" ON "dependencias" USING btree ("origem_id","destino_id");--> statement-breakpoint
CREATE UNIQUE INDEX "pont_uq" ON "pontuacoes" USING btree ("projeto_id","criterio_id");--> statement-breakpoint
CREATE UNIQUE INDEX "proj_obj_uq" ON "projeto_objetivos" USING btree ("projeto_id","objetivo_id");