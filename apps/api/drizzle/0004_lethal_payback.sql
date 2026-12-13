CREATE TABLE "ajustes" (
	"clave" text PRIMARY KEY NOT NULL,
	"datos" jsonb NOT NULL,
	"actualizado_en" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "creditos" (
	"id" text PRIMARY KEY NOT NULL,
	"cliente_id" text NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "datos_factura_clientes" (
	"cliente_id" text PRIMARY KEY NOT NULL,
	"datos" jsonb NOT NULL,
	"actualizado_en" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "facturas" (
	"id" text PRIMARY KEY NOT NULL,
	"solicitud_id" text NOT NULL,
	"estado" text NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "liquidaciones" (
	"id" text PRIMARY KEY NOT NULL,
	"persona_id" text NOT NULL,
	"semana_inicio" text NOT NULL,
	"estado" text NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lista_espera" (
	"id" text PRIMARY KEY NOT NULL,
	"telefono" text NOT NULL,
	"municipio_id" text NOT NULL,
	"zona" integer,
	"avisada_en" text,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quejas" (
	"id" text PRIMARY KEY NOT NULL,
	"cliente_id" text,
	"vence_resolucion" text NOT NULL,
	"resuelta" boolean NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tarifarios" (
	"id" text PRIMARY KEY NOT NULL,
	"vigente_desde" text NOT NULL,
	"datos" jsonb NOT NULL,
	"creado_en" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "trabajos" (
	"nombre" text PRIMARY KEY NOT NULL,
	"ultima_corrida" text,
	"ultimo_resultado" text,
	"ultimo_error" text
);
--> statement-breakpoint
ALTER TABLE "avisos" ADD COLUMN "intentos" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "avisos" ADD COLUMN "proximo_intento_en" text;--> statement-breakpoint
ALTER TABLE "avisos" ADD COLUMN "ultimo_error" text;--> statement-breakpoint
ALTER TABLE "creditos" ADD CONSTRAINT "creditos_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "datos_factura_clientes" ADD CONSTRAINT "datos_factura_clientes_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "facturas" ADD CONSTRAINT "facturas_solicitud_id_solicitudes_id_fk" FOREIGN KEY ("solicitud_id") REFERENCES "public"."solicitudes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "creditos_cliente_idx" ON "creditos" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "facturas_solicitud_idx" ON "facturas" USING btree ("solicitud_id");--> statement-breakpoint
CREATE INDEX "facturas_estado_idx" ON "facturas" USING btree ("estado");--> statement-breakpoint
CREATE UNIQUE INDEX "liquidaciones_persona_semana_uq" ON "liquidaciones" USING btree ("persona_id","semana_inicio");--> statement-breakpoint
CREATE INDEX "lista_espera_zona_idx" ON "lista_espera" USING btree ("municipio_id","zona");--> statement-breakpoint
CREATE INDEX "quejas_cliente_idx" ON "quejas" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "quejas_pendientes_idx" ON "quejas" USING btree ("resuelta","vence_resolucion");--> statement-breakpoint
CREATE INDEX "avisos_estado_idx" ON "avisos" USING btree ("estado","proximo_intento_en");