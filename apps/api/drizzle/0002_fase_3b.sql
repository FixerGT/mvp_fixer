CREATE TABLE "archivos" (
	"id" text PRIMARY KEY NOT NULL,
	"clave" text NOT NULL,
	"proposito" text NOT NULL,
	"tipo_mime" text NOT NULL,
	"tamano_bytes" integer NOT NULL,
	"nombre" text NOT NULL,
	"subido_por" jsonb,
	"solicitud_id" text,
	"vinculado_en" text,
	"creado_en" text NOT NULL,
	"borrado_en" text,
	CONSTRAINT "archivos_clave_unique" UNIQUE("clave")
);
--> statement-breakpoint
CREATE TABLE "avisos" (
	"secuencia" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "avisos_secuencia_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"id" text NOT NULL,
	"creado_en" text NOT NULL,
	"tipo" text NOT NULL,
	"canal" text NOT NULL,
	"estado" text NOT NULL,
	"destino_tipo" text NOT NULL,
	"destino_id" text,
	"telefono_oculto" text NOT NULL,
	"solicitud_id" text,
	"texto" text NOT NULL,
	"enlace" text,
	CONSTRAINT "avisos_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE "chats" (
	"solicitud_id" text PRIMARY KEY NOT NULL,
	"estado" text NOT NULL,
	"proveedor_id" text
);
--> statement-breakpoint
CREATE TABLE "limites" (
	"clave" text PRIMARY KEY NOT NULL,
	"conteo" integer NOT NULL,
	"expira_en" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mensajes" (
	"id" text PRIMARY KEY NOT NULL,
	"solicitud_id" text NOT NULL,
	"proveedor_id" text NOT NULL,
	"enviado_en" text NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "posiciones_en_camino" (
	"solicitud_id" text PRIMARY KEY NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"precision_m" double precision NOT NULL,
	"en" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "postulaciones" (
	"id" text PRIMARY KEY NOT NULL,
	"referencia" text NOT NULL,
	"etapa" text NOT NULL,
	"telefono" text NOT NULL,
	"creada_en" text NOT NULL,
	"actualizada_en" text NOT NULL,
	"datos" jsonb NOT NULL,
	CONSTRAINT "postulaciones_referencia_unique" UNIQUE("referencia")
);
--> statement-breakpoint
ALTER TABLE "chats" ADD CONSTRAINT "chats_solicitud_id_solicitudes_id_fk" FOREIGN KEY ("solicitud_id") REFERENCES "public"."solicitudes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensajes" ADD CONSTRAINT "mensajes_solicitud_id_solicitudes_id_fk" FOREIGN KEY ("solicitud_id") REFERENCES "public"."solicitudes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posiciones_en_camino" ADD CONSTRAINT "posiciones_en_camino_solicitud_id_solicitudes_id_fk" FOREIGN KEY ("solicitud_id") REFERENCES "public"."solicitudes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "archivos_solicitud_idx" ON "archivos" USING btree ("solicitud_id");--> statement-breakpoint
CREATE INDEX "archivos_creado_idx" ON "archivos" USING btree ("creado_en");--> statement-breakpoint
CREATE INDEX "avisos_creado_idx" ON "avisos" USING btree ("creado_en");--> statement-breakpoint
CREATE INDEX "limites_expira_idx" ON "limites" USING btree ("expira_en");--> statement-breakpoint
CREATE INDEX "mensajes_solicitud_idx" ON "mensajes" USING btree ("solicitud_id","enviado_en");--> statement-breakpoint
CREATE INDEX "mensajes_proveedor_idx" ON "mensajes" USING btree ("proveedor_id");--> statement-breakpoint
CREATE INDEX "postulaciones_etapa_idx" ON "postulaciones" USING btree ("etapa","creada_en");