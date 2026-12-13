#!/usr/bin/env bash
# Respaldo cifrado de la base de datos. Corre dentro de la imagen "respaldo" (ver compose.yml):
#   docker compose -f infra/compose.yml --profile herramientas run --rm respaldo respaldo
#
# 1. pg_dump -Fc  →  2. se cifra con age (llave PÚBLICA: en el servidor no hay forma de descifrar)
# 3. se copia a un almacén externo con rclone (R2)  →  4. se podan los viejos:
#    7 diarios, 4 semanales (domingos) y 6 mensuales (día 1).
# Si algo falla: queda anotado en la tabla `trabajos` y se avisa por correo.
set -euo pipefail

DIR="${RESPALDO_DIR:-/respaldos}"
: "${RESPALDO_AGE_PUBLICA:?Falta RESPALDO_AGE_PUBLICA (la llave pública de age, age1…)}"
DESTINO="${RESPALDO_DESTINO:-}"
fecha="$(date +%Y-%m-%d_%H%M)"
nombre="fixer_${fecha}.dump.age"
mkdir -p "$DIR/diarios" "$DIR/semanales" "$DIR/mensuales"

anotar() { # $1 = ok|error  $2 = mensaje
  local m="${2//\'/ }"
  psql -qAt -c "insert into trabajos (nombre, ultima_corrida, ultimo_resultado, ultimo_error)
                values ('respaldo', now() at time zone 'utc', '$1', nullif('${m:0:300}', ''))
                on conflict (nombre) do update set ultima_corrida = excluded.ultima_corrida,
                  ultimo_resultado = excluded.ultimo_resultado, ultimo_error = excluded.ultimo_error" >/dev/null 2>&1 || true
}

avisar() { # $1 = mensaje
  if [[ -n "${RESPALDO_AVISAR_A:-}" && -n "${FIXER_RESEND_API_KEY:-}" ]]; then
    curl -fsS -X POST https://api.resend.com/emails \
      -H "Authorization: Bearer ${FIXER_RESEND_API_KEY}" -H 'Content-Type: application/json' \
      -d "{\"from\":\"${FIXER_CORREO_DESDE:-Fixer <onboarding@resend.dev>}\",\"to\":[\"${RESPALDO_AVISAR_A}\"],\"subject\":\"Falló el respaldo de Fixer\",\"text\":\"$1\"}" \
      >/dev/null 2>&1 || true
  fi
}

fallo() {
  local linea="$1"
  echo "[respaldo] FALLÓ (línea $linea)" >&2
  anotar error "Falló el respaldo (línea $linea)"
  avisar "El respaldo de la base de datos no se pudo hacer (línea $linea). Revisa el servidor."
  rm -f "$DIR/diarios/$nombre.tmp"
  exit 1
}
trap 'fallo $LINENO' ERR

echo "[respaldo] pg_dump → age → $DIR/diarios/$nombre"
pg_dump -Fc --no-owner --no-acl | age -r "$RESPALDO_AGE_PUBLICA" > "$DIR/diarios/$nombre.tmp"
# Un respaldo vacío o sin el encabezado de age no sirve.
[[ -s "$DIR/diarios/$nombre.tmp" ]] || { echo "[respaldo] el archivo quedó vacío" >&2; false; }
head -c 22 "$DIR/diarios/$nombre.tmp" | grep -q 'age-encryption.org' || { echo "[respaldo] no parece un archivo de age" >&2; false; }
mv "$DIR/diarios/$nombre.tmp" "$DIR/diarios/$nombre"
(cd "$DIR/diarios" && sha256sum "$nombre" > "$nombre.sha256")

# Semanal (domingo) y mensual (día 1): copias que viven más.
[[ "$(date +%u)" == "7" ]] && cp "$DIR/diarios/$nombre" "$DIR/semanales/$nombre"
[[ "$(date +%d)" == "01" ]] && cp "$DIR/diarios/$nombre" "$DIR/mensuales/$nombre"

podar_local() { # $1 = carpeta  $2 = cuántos se quedan
  # shellcheck disable=SC2012
  ls -1 "$DIR/$1"/fixer_*.dump.age 2>/dev/null | sort | head -n "-$2" | while read -r f; do rm -f "$f" "$f.sha256"; done || true
}
podar_local diarios 7
podar_local semanales 4
podar_local mensuales 6

if [[ -n "$DESTINO" ]]; then
  echo "[respaldo] copiando a $DESTINO"
  rclone copyto "$DIR/diarios/$nombre" "$DESTINO/diarios/$nombre"
  [[ -f "$DIR/semanales/$nombre" ]] && rclone copyto "$DIR/semanales/$nombre" "$DESTINO/semanales/$nombre"
  [[ -f "$DIR/mensuales/$nombre" ]] && rclone copyto "$DIR/mensuales/$nombre" "$DESTINO/mensuales/$nombre"
  podar_remoto() {
    rclone lsf "$DESTINO/$1" --files-only 2>/dev/null | grep -E '^fixer_.*\.dump\.age$' | sort | head -n "-$2" | while read -r f; do
      rclone deletefile "$DESTINO/$1/$f"
    done || true
  }
  podar_remoto diarios 7
  podar_remoto semanales 4
  podar_remoto mensuales 6
else
  echo "[respaldo] sin RESPALDO_DESTINO: el respaldo queda solo en este servidor (no protege contra perder el servidor)"
fi

tam="$(du -h "$DIR/diarios/$nombre" | cut -f1)"
anotar ok ""
echo "[respaldo] listo: $nombre ($tam)"
