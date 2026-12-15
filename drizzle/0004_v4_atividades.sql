CREATE TYPE "public"."estado_atividade" AS ENUM('planeado', 'em_curso', 'concluido', 'falhado');--> statement-breakpoint
CREATE TYPE "public"."tipo_atividade" AS ENUM('levantamento', 'reuniao', 'teste', 'formacao', 'hypercare');--> statement-breakpoint
CREATE TABLE "atividades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"tipo" "tipo_atividade" NOT NULL,
	"subtipo" text,
	"titulo" text NOT NULL,
	"data" date,
	"data_fim" date,
	"participantes" text,
	"responsavel" text,
	"estado" "estado_atividade" DEFAULT 'planeado' NOT NULL,
	"resultado" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "atividades" ADD CONSTRAINT "atividades_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "atividades_projeto_idx" ON "atividades" USING btree ("projeto_id","tipo");