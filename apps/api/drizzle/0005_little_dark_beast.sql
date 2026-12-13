ALTER TABLE "clientes" ADD COLUMN "terminos_version" text;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "totp_secreto" text;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "totp_activo_en" text;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "totp_ultimo_paso" integer;