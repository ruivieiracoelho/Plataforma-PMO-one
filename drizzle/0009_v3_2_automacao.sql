CREATE TABLE "configuracoes" (
	"chave" text PRIMARY KEY NOT NULL,
	"valor" jsonb NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" uuid
);
--> statement-breakpoint
CREATE TABLE "dependencias_tarefa" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"predecessora_id" uuid NOT NULL,
	"sucessora_id" uuid NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "atividades_raci" ADD COLUMN "fase" "tipo_fase";--> statement-breakpoint
ALTER TABLE "notificacoes" ADD COLUMN "chave" text;--> statement-breakpoint
ALTER TABLE "configuracoes" ADD CONSTRAINT "configuracoes_atualizado_por_utilizadores_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependencias_tarefa" ADD CONSTRAINT "dependencias_tarefa_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependencias_tarefa" ADD CONSTRAINT "dependencias_tarefa_predecessora_id_tarefas_id_fk" FOREIGN KEY ("predecessora_id") REFERENCES "public"."tarefas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dependencias_tarefa" ADD CONSTRAINT "dependencias_tarefa_sucessora_id_tarefas_id_fk" FOREIGN KEY ("sucessora_id") REFERENCES "public"."tarefas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dep_tarefa_uq" ON "dependencias_tarefa" USING btree ("predecessora_id","sucessora_id");--> statement-breakpoint
CREATE INDEX "dep_tarefa_projeto_idx" ON "dependencias_tarefa" USING btree ("projeto_id");--> statement-breakpoint
CREATE UNIQUE INDEX "notificacoes_chave_uq" ON "notificacoes" USING btree ("utilizador_id","chave");