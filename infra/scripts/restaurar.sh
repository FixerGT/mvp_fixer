#!/usr/bin/env bash
# Restaura un respaldo en una base NUEVA y vacía, y muestra cuántas filas trae cada tabla clave
# para comprobar que sirve. Nunca pisa la base de producción: si el respaldo es bueno, el cambio
# se hace a mano (docs/operacion/restauracion.md).
#
#   restaurar <archivo.dump.age | diarios/<nombre> | semanales/<nombre> | mensuales/<nombre>> [base_destino]
#
# Necesita la llave PRIVADA de age montada en un archivo: RESPALDO_AGE_PRIVADA_ARCHIVO (por defecto /llave/age.key).
set -euo pipefail

origen="${1:?Uso: restaurar <archivo.dump.age | diarios/nombre> [base_destino]}"
base="${2:-fixer_restaurada}"
llave="${RESPALDO_AGE_PRIVADA_ARCHIVO:-/llave/age.key}"
DIR="${RESPALDO_DIR:-/respaldos}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

[[ -f "$llave" ]] || { echo "[restaurar] no encuentro la llave privada en $llave" >&2; exit 1; }
[[ "$base" =~ ^[a-z_][a-z0-9_]{0,40}$ ]] || { echo "[restaurar] nombre de base no válido" >&2; exit 1; }
[[ "$base" != "fixer" ]] || { echo "[restaurar] no se restaura sobre la base de producción (fixer). Usa otro nombre." >&2; exit 1; }

# De dónde viene el archivo: una ruta, un nombre en el volumen local o un nombre en el almacén externo.
if [[ -f "$origen" ]]; then
  archivo="$origen"
elif [[ -f "$DIR/$origen" ]]; then
  archivo="$DIR/$origen"
elif [[ -n "${RESPALDO_DESTINO:-}" ]]; then
  echo "[restaurar] bajando $origen de $RESPALDO_DESTINO"
  rclone copyto "$RESPALDO_DESTINO/$origen" "$tmp/respaldo.age"
  archivo="$tmp/respaldo.age"
else
  echo "[restaurar] no encuentro $origen" >&2; exit 1
fi

# La suma de comprobación, si está al lado, tiene que coincidir.
if [[ -f "$archivo.sha256" ]]; then
  (cd "$(dirname "$archivo")" && sha256sum -c "$(basename "$archivo").sha256") >/dev/null || { echo "[restaurar] la suma de comprobación NO coincide: el archivo está dañado" >&2; exit 1; }
fi

echo "[restaurar] creando la base $base"
psql -qAt -d postgres -c "drop database if exists $base" -c "create database $base"
# Si algo sale mal (llave equivocada, archivo dañado), no queda una base a medias.
limpiar() {
  echo "[restaurar] FALLÓ: se borra la base $base para no dejarla a medias. ¿La llave privada es la que corresponde?" >&2
  psql -qAt -d postgres -c "drop database if exists $base" >/dev/null 2>&1 || true
}
trap limpiar ERR
echo "[restaurar] descifrando y restaurando…"
age -d -i "$llave" "$archivo" | pg_restore --no-owner --no-acl -d "$base"
trap - ERR

echo "[restaurar] filas por tabla clave en $base:"
for t in clientes hogares solicitudes proveedores usuarios bitacora avisos tarifarios; do
  printf '  %-14s %s\n' "$t" "$(psql -qAt -d "$base" -c "select count(*) from $t" 2>/dev/null || echo 'no existe')"
done
echo "[restaurar] listo. La base restaurada es: $base"
