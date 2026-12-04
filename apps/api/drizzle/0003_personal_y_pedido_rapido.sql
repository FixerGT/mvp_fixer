CREATE TABLE "avisos_leidos" (
	"cuenta" text NOT NULL,
	"aviso_id" text NOT NULL,
	"leido_en" text NOT NULL,
	CONSTRAINT "avisos_leidos_cuenta_aviso_id_pk" PRIMARY KEY("cuenta","aviso_id")
);
--> statement-breakpoint
CREATE TABLE "disponibilidades" (
	"proveedor_id" text PRIMARY KEY NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "favoritas" (
	"cliente_id" text NOT NULL,
	"proveedor_id" text NOT NULL,
	"datos" jsonb NOT NULL,
	CONSTRAINT "favoritas_cliente_id_proveedor_id_pk" PRIMARY KEY("cliente_id","proveedor_id")
);
--> statement-breakpoint
CREATE TABLE "preferencias_hogar" (
	"hogar_id" text PRIMARY KEY NOT NULL,
	"cliente_id" text NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "recurrencias" (
	"id" text PRIMARY KEY NOT NULL,
	"cliente_id" text NOT NULL,
	"hogar_id" text NOT NULL,
	"estado" text NOT NULL,
	"proxima_fecha" text NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reputaciones" (
	"proveedor_id" text PRIMARY KEY NOT NULL,
	"datos" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "favoritas" ADD CONSTRAINT "favoritas_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferencias_hogar" ADD CONSTRAINT "preferencias_hogar_hogar_id_hogares_id_fk" FOREIGN KEY ("hogar_id") REFERENCES "public"."hogares"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "preferencias_hogar" ADD CONSTRAINT "preferencias_hogar_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrencias" ADD CONSTRAINT "recurrencias_cliente_id_clientes_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."clientes"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurrencias" ADD CONSTRAINT "recurrencias_hogar_id_hogares_id_fk" FOREIGN KEY ("hogar_id") REFERENCES "public"."hogares"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "preferencias_hogar_cliente_idx" ON "preferencias_hogar" USING btree ("cliente_id");--> statement-breakpoint
CREATE INDEX "recurrencias_cliente_idx" ON "recurrencias" USING btree ("cliente_id");