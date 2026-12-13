# Respaldo y restauración

La base de datos se respalda todos los días a las 02:30 (hora de Guatemala), cifrada, y se copia fuera del
servidor. **Un respaldo que nunca se restauró no es un respaldo**: este documento describe el
procedimiento y lo que ya se probó.

## Cómo funciona

1. `pg_dump -Fc` saca la base completa.
2. Se cifra con **age** usando la llave **pública**. En el servidor no existe la llave que descifra: quien
   entre al servidor no puede leer los respaldos.
3. Se copia a un almacén externo (Cloudflare R2) con `rclone`.
4. Se podan los viejos: **7 diarios, 4 semanales (domingos) y 6 mensuales (día 1)**, en el servidor y en R2.
5. Queda anotado en la tabla `trabajos` (`nombre = 'respaldo'`). Si falla, queda el error ahí y se manda un
   correo a `RESPALDO_AVISAR_A`.

Todo corre en la imagen `respaldo` (`infra/docker/respaldo.Dockerfile`), así que el servidor solo necesita
Docker. El cron lo instala `infra/scripts/provisionar-vps.sh`.

## Antes de la primera vez: las llaves

En **tu computador** (no en el servidor):

```bash
docker run --rm --entrypoint age-keygen alpine:3.21 sh -c 'apk add -q age && age-keygen'
# o, con age instalado:  age-keygen -o fixer-respaldos.key
```

- La línea `Public key: age1…` va en `infra/.env` como `RESPALDO_AGE_PUBLICA`.
- El archivo con la llave **privada** se guarda **fuera del servidor y fuera del repositorio**: en el
  gestor de contraseñas del negocio y en una copia impresa o en un USB guardado. Sin ella, los respaldos
  no se pueden abrir. Con ella, cualquiera que tenga un respaldo puede leerlo: tratarla como la contraseña
  más importante.

## Hacer un respaldo a mano

```bash
docker compose -f infra/compose.yml --env-file infra/.env --profile herramientas run --rm respaldo respaldo
```

Salida esperada:

```
[respaldo] pg_dump → age → /respaldos/diarios/fixer_2026-12-13_1506.dump.age
[respaldo] listo: fixer_2026-12-13_1506.dump.age (64.0K)
```

## Restaurar

Siempre en una base **nueva**; nunca encima de la de producción (el script se niega a usar el nombre `fixer`).

```bash
docker compose -f infra/compose.yml --env-file infra/.env --profile herramientas run --rm \
  -v /ruta/a/fixer-respaldos.key:/llave/age.key:ro \
  respaldo restaurar diarios/fixer_2026-12-13_1506.dump.age fixer_restaurada
```

El archivo puede ser un nombre del volumen local (`diarios/…`, `semanales/…`, `mensuales/…`) o, si
`RESPALDO_DESTINO` está puesto, uno del almacén externo (se baja solo). Si hay una suma de comprobación
junto al archivo (`.sha256`), se verifica antes de tocar nada.

Salida esperada:

```
[restaurar] creando la base fixer_restaurada
[restaurar] descifrando y restaurando…
[restaurar] filas por tabla clave en fixer_restaurada:
  clientes       1
  hogares        0
  solicitudes    0
  proveedores    7
  usuarios       3
  …
[restaurar] listo. La base restaurada es: fixer_restaurada
```

Compara esos números con la base real (`select count(*) from clientes`, etc.). Si coinciden, el respaldo
sirve.

### Si hay que reemplazar la base de producción de verdad

1. Avisar al equipo: durante el cambio, la web y WhatsApp dejan de funcionar.
2. `docker compose … stop web api trabajador`
3. Renombrar: `ALTER DATABASE fixer RENAME TO fixer_anterior;` y `ALTER DATABASE fixer_restaurada RENAME TO fixer;`
   (desde `psql -d postgres`).
4. `docker compose … start api trabajador web` y revisar `/v1/salud` y `/v1/salud/trabajador`.
5. Conservar `fixer_anterior` hasta confirmar que todo está bien.

## Lo que ya se probó (2026-12-13, en una máquina local con Docker)

Con Postgres 16 en contenedor y la API real (migraciones y semilla aplicadas):

| Prueba | Resultado |
| --- | --- |
| Respaldo cifrado con age y registro en `trabajos` | ✅ `ultimo_resultado = ok` |
| Restaurar en una base nueva y comparar filas por tabla | ✅ coinciden |
| Un dato escrito a mano (un cliente y una entrada de lista de espera) aparece en la base restaurada | ✅ |
| Restaurar con una **llave equivocada** | ✅ falla, y la base a medias se borra sola |
| Restaurar un archivo **dañado** (un byte cambiado) | ✅ la suma de comprobación lo rechaza antes de tocar nada |
| Restaurar sobre la base de producción (`fixer`) | ✅ el script se niega |
| Poda: con 10 diarios viejos más 2 nuevos quedan **7** | ✅ |

**Lo que NO se pudo probar sin un servidor real y cuentas del negocio:** la copia a Cloudflare R2 (hace falta
la cuenta y las llaves), el aviso por correo al fallar (hace falta la llave de Resend) y el cron del servidor
(`provisionar-vps.sh`). Antes de salir hay que hacer un respaldo con `RESPALDO_DESTINO` puesto, borrar el local y
restaurar **desde R2**.

## Ensayo mensual

El primer lunes de cada mes: restaurar el último respaldo en una base de prueba y comparar números. Anotar la
fecha y el resultado en la bitácora de operación. Un respaldo que no se ensaya se asume perdido.
