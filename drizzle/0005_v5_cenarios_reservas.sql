CREATE TYPE "public"."decisao_cenario" AS ENUM('manter', 'adiar', 'cancelar');--> statement-breakpoint
CREATE TYPE "public"."estado_reserva" AS ENUM('pendente', 'confirmada', 'recusada');--> statement-breakpoint
CREATE TABLE "cenario_decisoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cenario_id" uuid NOT NULL,
	"projeto_id" uuid NOT NULL,
	"decisao" "decisao_cenario" DEFAULT 'manter' NOT NULL,
	"dias" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cenarios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"descricao" text,
	"criado_por" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reservas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"projeto_id" uuid NOT NULL,
	"equipa_id" uuid NOT NULL,
	"recurso_id" uuid,
	"inicio" date NOT NULL,
	"fim" date NOT NULL,
	"motivo" text NOT NULL,
	"estado" "estado_reserva" DEFAULT 'pendente' NOT NULL,
	"pedido_por" uuid,
	"decidido_por" uuid,
	"decidido_em" timestamp with time zone,
	"comentario" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cenario_decisoes" ADD CONSTRAINT "cenario_decisoes_cenario_id_cenarios_id_fk" FOREIGN KEY ("cenario_id") REFERENCES "public"."cenarios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cenario_decisoes" ADD CONSTRAINT "cenario_decisoes_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cenarios" ADD CONSTRAINT "cenarios_criado_por_utilizadores_id_fk" FOREIGN KEY ("criado_por") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_projeto_id_projetos_id_fk" FOREIGN KEY ("projeto_id") REFERENCES "public"."projetos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_equipa_id_equipas_id_fk" FOREIGN KEY ("equipa_id") REFERENCES "public"."equipas"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_recurso_id_recursos_id_fk" FOREIGN KEY ("recurso_id") REFERENCES "public"."recursos"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_pedido_por_utilizadores_id_fk" FOREIGN KEY ("pedido_por") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservas" ADD CONSTRAINT "reservas_decidido_por_utilizadores_id_fk" FOREIGN KEY ("decidido_por") REFERENCES "public"."utilizadores"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cenario_decisoes_uq" ON "cenario_decisoes" USING btree ("cenario_id","projeto_id");