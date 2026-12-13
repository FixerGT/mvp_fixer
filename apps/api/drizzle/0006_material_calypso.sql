CREATE TABLE "retos_whatsapp" (
	"id" text PRIMARY KEY NOT NULL,
	"telefono" text NOT NULL,
	"tipo" text NOT NULL,
	"hash_frase" text NOT NULL,
	"hash_reclamo" text NOT NULL,
	"creado_en" text NOT NULL,
	"vence_en" text NOT NULL,
	"cumplido_en" text,
	"entregado_en" text
);
--> statement-breakpoint
CREATE TABLE "sofia_conversaciones" (
	"id" text PRIMARY KEY NOT NULL,
	"wa_id" text NOT NULL,
	"estado" text NOT NULL,
	"tomada_por" text,
	"motivo_pase" text,
	"creada_en" text NOT NULL,
	"actualizada_en" text NOT NULL,
	CONSTRAINT "sofia_conversaciones_wa_id_unique" UNIQUE("wa_id")
);
--> statement-breakpoint
CREATE TABLE "sofia_mensajes" (
	"id" text PRIMARY KEY NOT NULL,
	"conversacion_id" text NOT NULL,
	"rol" text NOT NULL,
	"texto" text NOT NULL,
	"herramientas" jsonb,
	"proveedor" text,
	"modelo" text,
	"tokens_entrada" integer,
	"tokens_salida" integer,
	"tokens_cache" integer,
	"costo_micro_usd" integer,
	"guardas" jsonb,
	"creado_en" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wa_contactos" (
	"wa_id" text PRIMARY KEY NOT NULL,
	"ultimo_entrante_en" text,
	"nombre_perfil" text,
	"creado_en" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wa_entrantes" (
	"wamid" text PRIMARY KEY NOT NULL,
	"wa_id" text NOT NULL,
	"tipo" text NOT NULL,
	"texto" text,
	"recibido_en" text NOT NULL,
	"procesado_en" text,
	"error" text
);
--> statement-breakpoint
ALTER TABLE "avisos" ADD COLUMN "wamid" text;--> statement-breakpoint
ALTER TABLE "avisos" ADD COLUMN "estado_entrega" text;--> statement-breakpoint
ALTER TABLE "sofia_mensajes" ADD CONSTRAINT "sofia_mensajes_conversacion_id_sofia_conversaciones_id_fk" FOREIGN KEY ("conversacion_id") REFERENCES "public"."sofia_conversaciones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "retos_wa_telefono_idx" ON "retos_whatsapp" USING btree ("telefono","creado_en");--> statement-breakpoint
CREATE INDEX "retos_wa_frase_idx" ON "retos_whatsapp" USING btree ("hash_frase");--> statement-breakpoint
CREATE INDEX "sofia_conv_estado_idx" ON "sofia_conversaciones" USING btree ("estado","actualizada_en");--> statement-breakpoint
CREATE INDEX "sofia_msg_conv_idx" ON "sofia_mensajes" USING btree ("conversacion_id","creado_en");--> statement-breakpoint
CREATE INDEX "sofia_msg_dia_idx" ON "sofia_mensajes" USING btree ("creado_en");--> statement-breakpoint
CREATE INDEX "wa_entrantes_pendientes_idx" ON "wa_entrantes" USING btree ("procesado_en","recibido_en");--> statement-breakpoint
CREATE INDEX "wa_entrantes_wa_idx" ON "wa_entrantes" USING btree ("wa_id");