-- La bitácora es solo de agregar: la base rechaza editar, borrar o vaciar eventos,
-- también si alguien entra directo con SQL (no depende de la API).
CREATE OR REPLACE FUNCTION fixer_bitacora_inmutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'La bitácora es solo de agregar: no se puede % un evento', lower(TG_OP)
    USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER bitacora_sin_cambios
  BEFORE UPDATE OR DELETE ON "bitacora"
  FOR EACH ROW EXECUTE FUNCTION fixer_bitacora_inmutable();
--> statement-breakpoint
CREATE TRIGGER bitacora_sin_vaciar
  BEFORE TRUNCATE ON "bitacora"
  FOR EACH STATEMENT EXECUTE FUNCTION fixer_bitacora_inmutable();
