# Secretos

Ninguno va en el repositorio. Viven en variables de entorno del servidor.

| Secreto | Para qué | Cómo se rota |
|---|---|---|
| `FIXER_PEPPER` | HMAC de los códigos de acceso | Cambiarlo cierra los códigos pendientes; las sesiones siguen (se guardan con SHA-256) |
| `FIXER_CODIGO_PILOTO`, `FIXER_CODIGO_DEMO` | Puertas de prueba (no existen en producción) | Cambiar el valor |
| `DATABASE_URL` | Base de datos | Rotar la contraseña en el proveedor y reiniciar |
| Llaves de archivos (S3/R2) | Fotos y documentos | Crear una llave nueva, cambiarla y revocar la anterior |
| Correo (Resend) | Acuses y avisos | Crear una llave nueva y revocar la anterior |
| Meta, LLM | **Pendientes**: llegan con Sofía (PT 7) | — |

Si una llave se filtra: revocarla primero, rotarla después y revisar la bitácora.
