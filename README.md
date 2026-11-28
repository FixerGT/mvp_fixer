# Fixer — MVP

Piloto de **Fixer** (FIXO GT): limpieza de casas en Guatemala con personal verificado. El equipo de FIXO cotiza, asigna, da seguimiento y cierra cada servicio.

Este piloto sirve para validar la idea, y está hecho para que cambiar las cosas sea barato.

## Estado

**Fase 1 (demo):** landing y demo navegable del flujo de cliente y del panel interno. Los datos son de ejemplo y viven en el navegador, en `localStorage`.

Las reglas del negocio ya son las reales: viven en `packages/domain` y tienen pruebas.

## Arranque

```bash
pnpm install
pnpm dev          # http://localhost:3000
pnpm test         # pruebas de dominio y datos
pnpm lint && pnpm typecheck && pnpm build
```

Requiere Node 22+ y pnpm 10.

## Rutas

| Ruta | Qué es |
| --- | --- |
| `/` | Landing |
| `/solicitar` | El cliente pide una limpieza |
| `/s/[token]` | Seguimiento privado del cliente: estado, cotización, comprobante y evaluación |
| `/panel` | Panel del equipo FIXO: bandeja, detalle, cotización, asignación, cierre y bitácora |

## Estructura

```
apps/web            Next.js 16 (App Router). Carpetas por feature en src/features/*
packages/domain     Reglas de negocio puras: estados, transiciones, choques, esquemas Zod, Q y hora GT
packages/data       Contrato FixerRepository + MockRepository (demo). En la fase 2, HttpRepository
packages/brand      Tokens de marca y logo (reutilizables por la futura app Expo)
packages/config     tsconfig compartido
docs/               Diseño aprobado y decisiones
```

## Decisiones pendientes de FIXO

Todas son configurables en `packages/domain/src/config/fixo.config.ts`:

- tarifario y nombres de los servicios;
- si el pago va antes o después del servicio;
- qué cuenta como cierre;
- la política de cancelación;
- qué datos del personal se guardan;
- el estado de WhatsApp Business;
- si el cliente tiene cuenta o solo enlace.

## Seguridad

- No hay secretos en el repositorio. Usa `.env.example` como guía.
- La demo no guarda archivos: el comprobante solo se previsualiza.
- El material de referencia de FIXO (HTML v6, logos, documentos) **no se versiona**.
