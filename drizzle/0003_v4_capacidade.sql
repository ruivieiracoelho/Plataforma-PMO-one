CREATE TYPE "public"."tipo_ausencia" AS ENUM('ferias', 'ausencia', 'feriado', 'bau', 'formacao');--> statement-breakpoint
CREATE TABLE "alocacoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"fase" "tipo_fase",
	"recurso_id" uuid,
	"perfil" text NOT NULL,
	"inicio" date NOT NULL,
	"fim" date NOT NULL,
	"percentagem" integer NOT NULL,
	"nota" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ausencias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"recurso_id" uuid,
	"tipo" "tipo_ausencia" NOT NULL,
	"inicio" date NOT NULL,
	"fim" date NOT NULL,
	"horas_dia" numeric(4, 1),
	"descricao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "equipas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"responsavel_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recursos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"utilizador_id" uuid,
	"equipa_id" uuid,
	"externo" boolean DEFAULT false NOT NULL,
	"perfil" text NOT NULL,
	"competencias" text,
	"rate" numeric(10, 2),
	"horas_semana" numeric(5, 1) DEFAULT '40' NOT NULL,
	"percent_projetos" integer DEFAULT 100 NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "alocacoes" ADD CONSTRAINT "alocacoes_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "alocacoes" ADD CONSTRAINT "alocacoes_recurso_id_recursos_id_fk" FOREIGN KEY ("recurso_id") REFERENCES "public"."recursos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ausencias" ADD CONSTRAINT "ausencias_recurso_id_recursos_id_fk" FOREIGN KEY ("recurso_id") REFERENCES "public"."recursos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipas" ADD CONSTRAINT "equipas_responsavel_id_utilizadores_id_fk" FOREIGN KEY ("responsavel_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recursos" ADD CONSTRAINT "recursos_utilizador_id_utilizadores_id_fk" FOREIGN KEY ("utilizador_id") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recursos" ADD CONSTRAINT "recursos_equipa_id_equipas_id_fk" FOREIGN KEY ("equipa_id") REFERENCES "public"."equipas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "alocacoes_projeto_idx" ON "alocacoes" USING btree ("projeto_id");--> statement-breakpoint
CREATE INDEX "alocacoes_recurso_idx" ON "alocacoes" USING btree ("recurso_id");--> statement-breakpoint
CREATE INDEX "ausencias_recurso_idx" ON "ausencias" USING btree ("recurso_id");--> statement-breakpoint
CREATE UNIQUE INDEX "equipas_nome_uq" ON "equipas" USING btree ("nome");