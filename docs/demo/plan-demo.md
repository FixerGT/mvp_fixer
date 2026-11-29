# Plan de demo: flujo completo de punta a punta

**Objetivo:** que un presentador recorra todo el ciclo de Fixer en ~8 minutos, en celular y laptop, con datos realistas de Guatemala.

**Fecha de la demo:** 29-nov-2026

---

## 1. Huecos encontrados

### Por rol y pantalla

| Rol | Pantalla | Archivo | Hueco |
|-----|----------|---------|-------|
| Todos | Panel | `apps/web/src/features/panel-shell/components/navegacion.tsx` | No existe `/panel/resumen` con métricas derivadas |
| Proveedor | — | — | No hay vista propia; según el dominio (`ROLES_POR_ACCION` en `packages/domain/src/solicitud/maquina.ts:57-71`), `iniciar` y `finalizar` son acciones de INTERNOS (agente/admin), no del proveedor. Decisión: **no crear vista de proveedor**; el agente marca en nombre de la técnica. Pero sí mostrar servicios del día por persona en el panel. |
| Agente | Bandeja vacía | `apps/web/src/features/bandeja/components/vista-bandeja.tsx:30-38` | Estado vacío ("Elige una solicitud") es solo texto gris, sin ilustración. |
| Agente | Lista vacía | `apps/web/src/features/bandeja/components/lista-bandeja.tsx:108-114` | "No hay solicitudes con este filtro" es texto plano. |
| Admin | Bitácora vacía | `apps/web/src/features/bitacora/components/tabla-bitacora.tsx:160-162` | "No hay registros con ese filtro" sin ilustración. |
| Presentador | Panel shell | `apps/web/src/features/panel-shell/components/panel-shell.tsx` | Falta acceso rápido para abrir el enlace de seguimiento del cliente de cualquier solicitud (hoy solo está en el detalle). |
| Presentador | Panel shell | ídem | "Reiniciar demo" está al fondo del sidebar; debería ser más visible durante la demo. |
| Semilla | `packages/data/src/mock/semilla.ts` | Solo 10 solicitudes; 8 estados pero distribución dispareja (1 cerrada, 1 cancelada, 2 sin evaluar, etc.). Faltan evaluaciones negativas, comprobantes rechazados, llamadas "no_contesta", cotizaciones rechazadas. |

### Ciclo completo que debe poder recorrerse en vivo

```
solicitar → solicitada → cotizar → cotizada → aceptar_cotizacion → confirmada
         → verificar_comprobante → asignada → iniciar → en_curso → finalizar
         → finalizada → registrar_llamada → cerrar → cerrada → evaluar (cliente)
```

Hoy se puede recorrer, pero la semilla no tiene solicitudes en cada estado para mostrar sin modificar.

---

## 2. Qué construir

### 2.1. Dashboard del panel (`/panel/resumen`)

**Ruta:** `/panel/resumen` (antes de Bandeja en la navegación lateral)

**Por qué:** el presentador abre el panel y ve de un vistazo qué hay. Demuestra que el sistema calcula métricas sin servidor.

**Contenido:**

| Bloque | Dato | Fuente |
|--------|------|--------|
| Conteo por estado | 8 chips con número (activas destacadas) | `solicitudes.filter(s => s.estado === x).length` |
| Ingresos verificados | Suma de cotización vigente de solicitudes con `pagoVerificado()` | `cotizacionVigente(s)?.montoCentavos` |
| Próximos servicios | 5 más cercanos con estado `asignada` o `en_curso`, ordenados por fecha y turno | Derivar de `solicitudes` |
| Calificación promedio | Promedio de estrellas de solicitudes evaluadas | `solicitudes.filter(s => s.evaluacion).map(s => s.evaluacion.estrellas)` |
| Servicios del día | Agrupados por proveedor: nombre, código, cliente, dirección corta, estado actual | Para el bloque "Equipo hoy" |

**Componentes a crear:**

- `apps/web/src/features/resumen/components/resumen.tsx`
- `apps/web/src/features/resumen/components/tarjeta-metrica.tsx`
- `apps/web/src/features/resumen/components/proximos-servicios.tsx`
- `apps/web/src/features/resumen/components/equipo-hoy.tsx`
- `apps/web/src/app/(panel)/panel/resumen/page.tsx`

**Criterios de aceptación:**

1. Mobile first: en 375px se apila todo; en ≥1024px 2–3 columnas.
2. Un solo botón principal: "Ir a la bandeja" si hay solicitudes activas; de lo contrario ninguno.
3. Colores de chips por estado reutilizan `COLOR_ESTADO` de `ui.tsx`.
4. Montos con `formatoQ` (centavos a quetzales).
5. `useConsulta('solicitudes')` y `useConsulta('proveedores')` para los datos.
6. Sección "Equipo hoy" muestra lo que cada proveedora tiene asignado hoy (fecha = hoyEnGuatemala).

**Guía visual:**

- Fondo `bg-bg`, tarjetas `bg-white` con `border border-line rounded-card`.
- Tipografía: títulos con `font-ui text-[20px] font-semibold tracking-normal`.
- Usar `Seccion` de `ui.tsx` para cada bloque.
- Icono de `/panel/resumen` en la navegación: casa o gráfica simple. Añadir a `iconos.tsx`.

---

### 2.2. Estados vacíos con ilustración

**Archivos a editar:**

- `apps/web/src/features/bandeja/components/vista-bandeja.tsx` (SinSeleccion)
- `apps/web/src/features/bandeja/components/lista-bandeja.tsx` (filtro vacío y búsqueda sin resultados)
- `apps/web/src/features/bitacora/components/tabla-bitacora.tsx` (sin registros)
- `apps/web/src/features/admin/components/proveedores.tsx` (si no hay proveedores)

**Componente compartido:**

Crear `apps/web/src/shared/ui/vacio.tsx`:

```tsx
export function Vacio({ titulo, texto, children }: { titulo: string; texto?: string; children?: ReactNode }) {
  return (
    <div className="grid place-items-center p-8 text-center">
      <DonNetoVacio className="h-24 w-24 text-anil-l" />
      <p className="mt-3 text-[15px] font-semibold text-ink">{titulo}</p>
      {texto && <p className="mt-1 text-mut">{texto}</p>}
      {children}
    </div>
  )
}
```

**Ilustración:** reutilizar `DonNeto` de `apps/web/src/features/landing/components/ilustraciones/don-neto.tsx`, versión simplificada o postura pensativa/esperando.

Crear `apps/web/src/shared/ui/don-neto-vacio.tsx` con un SVG inline pequeño (≤2KB), añil claro.

**Criterios de aceptación:**

1. Cada estado vacío muestra a Don Neto, título y texto.
2. Respeta `prefers-reduced-motion` (sin animación aquí).
3. Mobile y desktop coherentes.

---

### 2.3. Semilla rica y realista

**Archivo:** `packages/data/src/mock/semilla.ts`

**Qué agregar:**

- **18 solicitudes** distribuidas así:
  - 2 `solicitada` (recién llegadas, sin cotización)
  - 2 `cotizada` (esperando aceptación)
  - 2 `confirmada` (pagadas, sin asignar)
  - 3 `asignada` (próximos días)
  - 2 `en_curso` (hoy, ya iniciadas)
  - 2 `finalizada` (servicio hecho, llamada o cierre pendiente)
  - 3 `cerrada` (ciclo completo)
  - 2 `cancelada` (una por cliente, una por agente)

- **Variedad:**
  - Cotizaciones rechazadas/reemplazadas (versiones 2+).
  - Comprobante rechazado y resubido.
  - Llamada `no_contesta` seguida de segunda llamada.
  - Evaluaciones de 3, 4 y 5 estrellas con comentarios variados.

- **Datos guatemaltecos realistas:**
  - Nombres ficticios verosímiles (ej. Luisa Coy, Alejandro Xoyón, Patricia de León, Byron Choc, Flor Ixchel Tzul).
  - Direcciones reales: zonas de Guatemala, colonias de Mixco, condominios de Villa Nueva.
  - Teléfonos 8 dígitos variados (3xxx, 4xxx, 5xxx).
  - Montos en Q: 275, 350, 450, 650, 800, 1200 (en centavos × 100).

- **Repartición temporal:**
  - Algunas creadas hace 10–15 días (ya cerradas).
  - Algunas creadas ayer/hoy (en curso).
  - Próximas 1–5 días (asignadas, confirmadas).

**Nuevos proveedores:**

Añadir 1–2 proveedoras más para cubrir zonas distintas y mostrar "Equipo hoy".

**Criterios de aceptación:**

1. `pnpm test` sigue pasando (68 pruebas).
2. Semilla usa `crearSolicitud` y `aplicar` del dominio, igual que hoy.
3. Ningún dato personal real.
4. Al abrir la demo, la bandeja tiene solicitudes en cada estado sin tocar nada.

---

### 2.4. Herramientas del presentador

#### 2.4.1. Botón "Ver como cliente" en el detalle

**Archivo:** `apps/web/src/features/detalle-solicitud/components/datos-solicitud.tsx:63-72`

Ya existe el enlace "Cliente ve". Cambiar a botón más visible:

```tsx
<BotonPanel
  variante="fantasma"
  onClick={() => window.open(`/s/${s.token}`, '_blank')}
>
  <IconoEnlaceExterno />
  Abrir enlace del cliente
</BotonPanel>
```

Colocarlo arriba de la sección, no enterrado en los datos.

#### 2.4.2. Reiniciar demo más visible

**Archivo:** `apps/web/src/features/panel-shell/components/panel-shell.tsx`

En móvil, mover el botón de reiniciar a un lugar más accesible (dentro del header, como icono con tooltip).

En escritorio, agregar un separador y etiqueta "Demo" arriba de reiniciar para que se note.

#### 2.4.3. Selector de solicitud en el resumen

En `/panel/resumen`, la sección "Próximos servicios" debe ser enlazable a cada solicitud. Agregar botón "Ver todas" que va a la bandeja filtrada.

**Criterios de aceptación:**

1. El presentador puede abrir la vista del cliente en 1 clic desde el detalle.
2. Reiniciar demo es visible sin hacer scroll.
3. Desde el resumen se llega a cualquier solicitud.

---

### 2.5. Navegación actualizada

**Archivo:** `apps/web/src/features/panel-shell/components/navegacion.tsx`

Agregar al principio de `ITEMS`:

```ts
{
  href: '/panel/resumen',
  texto: 'Resumen',
  Icono: IconoResumen,
  activo: (r) => r === '/panel/resumen',
},
```

**Archivo:** `apps/web/src/features/panel-shell/components/iconos.tsx`

Crear `IconoResumen` (gráfica de barras o casa, 24×24).

---

## 3. Tareas de implementación (en orden)

| # | Tarea | Archivos | Criterio de aceptación |
|---|-------|----------|------------------------|
| 1 | Crear icono `IconoResumen` | `apps/web/src/features/panel-shell/components/iconos.tsx` | SVG 24×24, mismo estilo que los demás |
| 2 | Agregar ruta `/panel/resumen` a la navegación | `apps/web/src/features/panel-shell/components/navegacion.tsx` | Aparece primero en la lista, antes de Bandeja |
| 3 | Crear página de resumen con layout | `apps/web/src/app/(panel)/panel/resumen/page.tsx` | Renderiza sin errores |
| 4 | Crear componente `Resumen` con métricas derivadas | `apps/web/src/features/resumen/components/resumen.tsx` | Muestra conteos, ingresos, promedio, próximos |
| 5 | Crear `TarjetaMetrica` | `apps/web/src/features/resumen/components/tarjeta-metrica.tsx` | Reutilizable para cada stat |
| 6 | Crear `ProximosServicios` | `apps/web/src/features/resumen/components/proximos-servicios.tsx` | Lista los 5 siguientes con links |
| 7 | Crear `EquipoHoy` | `apps/web/src/features/resumen/components/equipo-hoy.tsx` | Agrupa por proveedor, servicios del día |
| 8 | Crear `DonNetoVacio` | `apps/web/src/shared/ui/don-neto-vacio.tsx` | SVG ≤2KB, añil claro |
| 9 | Crear componente `Vacio` | `apps/web/src/shared/ui/vacio.tsx` | Recibe título, texto, children |
| 10 | Usar `Vacio` en `SinSeleccion` de bandeja | `apps/web/src/features/bandeja/components/vista-bandeja.tsx` | Ilustración visible |
| 11 | Usar `Vacio` en lista vacía | `apps/web/src/features/bandeja/components/lista-bandeja.tsx` | Búsqueda y filtro vacíos |
| 12 | Usar `Vacio` en bitácora vacía | `apps/web/src/features/bitacora/components/tabla-bitacora.tsx` | Sin registros |
| 13 | Expandir semilla a 18 solicitudes | `packages/data/src/mock/semilla.ts` | Todas las pruebas pasan, estados bien repartidos |
| 14 | Agregar 2 proveedores nuevos a la semilla | ídem | Cobertura de zonas distintas |
| 15 | Mover "Ver enlace del cliente" a botón visible | `apps/web/src/features/detalle-solicitud/components/datos-solicitud.tsx` | 1 clic para abrir |
| 16 | Destacar "Reiniciar demo" en el panel shell | `apps/web/src/features/panel-shell/components/panel-shell.tsx` | Visible sin scroll |
| 17 | Verificar `pnpm lint && pnpm typecheck && pnpm test && pnpm build` | — | 68+ pruebas pasan, 0 errores |

---

## 4. Qué NO hacer en este paso

- No crear vista de proveedor con login propio (el dominio no lo soporta; `iniciar`/`finalizar` son INTERNOS).
- No conectar backend real (Vercel vendrá después).
- No agregar E2E (fuera del alcance de la demo).
- No modificar reglas del dominio (`packages/domain`).
- No agregar campos nuevos a `FixerRepository`.

---

## 5. Guía visual resumida

| Token | Uso |
|-------|-----|
| `--anil` / `bg-anil` | Botón principal, enlaces, selección activa |
| `--coral` / `bg-coral-l text-coral-d` | Alertas, peligro, estados urgentes |
| `--sol-l text-sol-d` | Avisos, estado solicitada, atención |
| `--ok-l text-ok` | Verificado, cerrada |
| `--bg` | Fondo general |
| `--soft` | Fondo hover, chips inactivos |
| `--line` | Bordes |
| `--mut` | Texto secundario |
| `font-ui` (Onest) | Todo el panel |
| `font-head` (Gabarito) | Títulos grandes (landing) |
| `rounded-card` (16px) | Tarjetas |
| `rounded-control` (8px) | Campos, botones |

**Un solo botón principal por pantalla.** En el resumen: ninguno o "Ir a la bandeja".

---

## 6. Guion de la demo (referencia)

1. **Resumen** (30s): abrir `/panel/resumen`, mostrar métricas, próximos servicios, equipo hoy.
2. **Nueva solicitud** (1m): desde el landing, hacer `/solicitar` paso a paso.
3. **Cotizar** (30s): ir a la bandeja, abrir la solicitud recién creada, cotizar.
4. **Ver como cliente** (30s): botón "Abrir enlace del cliente", aceptar cotización, subir comprobante.
5. **Verificar y asignar** (1m): volver al panel, verificar, asignar a Rosa.
6. **Iniciar y finalizar** (30s): marcar inicio, luego finalizar.
7. **Llamada y cierre** (30s): registrar llamada conforme, cerrar.
8. **Evaluación** (30s): desde el enlace del cliente, evaluar 5 estrellas.
9. **Bitácora** (30s): mostrar historial con todas las acciones.
10. **Reiniciar** (15s): reiniciar demo, mostrar que vuelve a los datos de ejemplo.

Total: ~6–7 minutos de flujo más margen.

---

*Este documento es el insumo para que el agente de implementación (Sonnet) construya sin re-decidir el diseño.*
