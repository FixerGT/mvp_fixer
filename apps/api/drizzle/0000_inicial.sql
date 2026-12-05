CREATE SEQUENCE "public"."solicitud_codigo_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "bitacora" (
	"secuencia" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "bitacora_secuencia_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"id" text NOT NULL,
	"en" text NOT NULL,
	"actor" jsonb NOT NULL,
	"accion" text NOT NULL,
	"entidad" text NOT NULL,
	"entidad_id" text NOT NULL,
	"antes" jsonb,
	"despues" jsonb,
	CONSTRAINT "bitacora_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE "clientes" (
	"id" text PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"telefono" text NOT NULL,
	"correo" text,
	"alta_por_equipo" jsonb,
	"privacidad_aceptada_en" text,
	"privacidad_pendiente" boolean DEFAULT false NOT NULL,
	"creado_en" text NOT NULL,
	CONSTRAINT "clientes_telefono_unique" UNIQUE("telefono")
);
--> statement-breakpoint
CREATE TABLE "codigos_acceso" (
	"id" text PRIMARY KEY NOT NULL,
	"tipo" text NOT NULL,
	"telefono" text NOT NULL,
	"codigo_hash" text NOT NULL,
	"creado_en" text NOT NULL,
	"expira_en" text NOT NULL,
	"intentos" integer DEFAULT 0 NOT NULL,
	"usado" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hogares" (
	"id" text PRIMARY KEY NOT NULL,
	"cliente_id" text NOT NULL,
	"alias" text NOT NULL,
	"tipo" text NOT NULL,
	"habitaciones" integer NOT NULL,
	"banos" integer NOT NULL,
	"niveles" integer NOT NULL,
	"mascotas" boolean NOT NULL,
	"municipio_id" text NOT NULL,
	"zona" integer,
	"archivada" boolean DEFAULT false NOT NULL,
	"verificacion" jsonb,
	"creada_en" text NOT NULL,
	"actualizada_en" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hogares_privado" (
	"hogar_id" text PRIMARY KEY NOT NULL,
	"direccion" text NOT NULL,
	"referencias" text NOT NULL,
	"acceso" jsonb NOT NULL,
	"lat" double precision,
	"lng" double precision,
	"personas_de_confianza" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "idempotencia" (
	"clave" text PRIMARY KEY NOT NULL,
	"entidad" text NOT NULL,
	"entidad_id" text NOT NULL,
	"creada_en" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "permisos_alta" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"telefono" text NOT NULL,
	"creado_en" text NOT NULL,
	"expira_en" text NOT NULL,
	"usado" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "proveedores" (
	"id" text PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"telefono" text NOT NULL,
	"municipios" jsonb NOT NULL,
	"activo" boolean NOT NULL,
	"foto" text,
	"identidad_verificada_en" text,
	"reclamos_perdidos" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "proveedores_telefono_unique" UNIQUE("telefono")
);
--> statement-breakpoint
CREATE TABLE "servicios" (
	"id" text PRIMARY KEY NOT NULL,
	"orden" integer NOT NULL,
	"activo" boolean NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sesiones" (
	"token_hash" text PRIMARY KEY NOT NULL,
	"tipo" text NOT NULL,
	"cuenta_id" text NOT NULL,
	"creada_en" text NOT NULL,
	"expira_en" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "solicitudes" (
	"id" text PRIMARY KEY NOT NULL,
	"codigo" text NOT NULL,
	"token" text NOT NULL,
	"estado" text NOT NULL,
	"cliente_id" text NOT NULL,
	"hogar_id" text NOT NULL,
	"proveedor_id" text,
	"fecha" text NOT NULL,
	"turno" text NOT NULL,
	"creada_en" text NOT NULL,
	"actualizada_en" text NOT NULL,
	"datos" jsonb NOT NULL,
	CONSTRAINT "solicitudes_codigo_unique" UNIQUE("codigo"),
	CONSTRAINT "solicitudes_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" text PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"telefono" text NOT NULL,
	"rol" text NOT NULL,
	"activo" boolean NOT NULL,
	CONSTRAINT "usuarios_telefono_unique" UNIQUE("telefono")
);
--> statement-breakpoint
ALTER TABLE "hogares" ADD CONSTRAINT "hogares_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hogares_privado" ADD CONSTRAINT "hogares_privado_hogar_id_hogares_id_fk" FOREIGN KEY ("hogar_id") REFERENCES "public"."hogares"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitudes" ADD CONSTRAINT "solicitudes_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "solicitudes" ADD CONSTRAINT "solicitudes_hogar_id_hogares_id_fk" FOREIGN KEY ("hogar_id") REFERENCES "public"."hogares"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bitacora_entidad_idx" ON "bitacora" USING btree ("entidad_id");--> statement-breakpoint
CREATE INDEX "codigos_acceso_telefono_idx" ON "codigos_acceso" USING btree ("telefono","creado_en");--> statement-breakpoint
CREATE INDEX "hogares_cliente_idx" ON "hogares" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "sesiones_cuenta_idx" ON "sesiones" USING btree ("cuenta_id");--> statement-breakpoint
CREATE INDEX "solicitudes_cliente_idx" ON "solicitudes" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "solicitudes_proveedor_fecha_idx" ON "solicitudes" USING btree ("proveedor_id","fecha");--> statement-breakpoint
CREATE INDEX "solicitudes_estado_idx" ON "solicitudes" USING btree ("estado");