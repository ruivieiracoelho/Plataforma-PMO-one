CREATE TYPE "public"."estado_procurement" AS ENUM('preparacao', 'rfp_enviado', 'avaliacao', 'decidido', 'cancelado');--> statement-breakpoint
CREATE TYPE "public"."resposta_rfp" AS ENUM('ootb', 'configuracao', 'customizacao', 'terceiros', 'nao_cumpre');--> statement-breakpoint
CREATE TABLE "proc_fornecedores" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"procurement_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"contacto" text,
	"valor_proposta" numeric(14, 2),
	"notas" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proc_requisitos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"procurement_id" uuid NOT NULL,
	"numero" integer NOT NULL,
	"descricao" text NOT NULL,
	"mandatorio" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proc_respostas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"requisito_id" uuid NOT NULL,
	"fornecedor_id" uuid NOT NULL,
	"resposta" "resposta_rfp" NOT NULL
);
--> statement-breakpoint
CREATE TABLE "procurements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"estado" "estado_procurement" DEFAULT 'preparacao' NOT NULL,
	"prazo_respostas" date,
	"fornecedor_escolhido_id" uuid,
	"justificacao" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "proc_fornecedores" ADD CONSTRAINT "proc_fornecedores_procurement_id_procurements_id_fk" FOREIGN KEY ("procurement_id") REFERENCES "public"."procurements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proc_requisitos" ADD CONSTRAINT "proc_requisitos_procurement_id_procurements_id_fk" FOREIGN KEY ("procurement_id") REFERENCES "public"."procurements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proc_respostas" ADD CONSTRAINT "proc_respostas_requisito_id_proc_requisitos_id_fk" FOREIGN KEY ("requisito_id") REFERENCES "public"."proc_requisitos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "proc_respostas" ADD CONSTRAINT "proc_respostas_fornecedor_id_proc_fornecedores_id_fk" FOREIGN KEY ("fornecedor_id") REFERENCES "public"."proc_fornecedores"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procurements" ADD CONSTRAINT "procurements_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "proc_respostas_uq" ON "proc_respostas" USING btree ("requisito_id","fornecedor_id");