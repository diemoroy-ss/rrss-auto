# Implementation Plan: Consolidación de la Separación Modular (Marketing, Carta QR y Fideliza)

> **Spec de referencia:** [tasks/spec-separacion-modular.md](./spec-separacion-modular.md)  
> **Estado:** Fase 2 y 3 — Planificación y Desglose listos para revisión antes de implementar  
> **Fecha:** 2026-11-18

---

## Overview

Este plan convierte la separación conceptual de **SocialPilot Marketing**, **SocialPilot Carta QR** y **SocialPilot Fideliza** en una separación técnica, comercial y de experiencia real de extremo a extremo. Avanzamos por cortes verticales de menor a mayor riesgo: primero la capa de rutas limpias `/panel/*` y guardas de acceso (frontend + backend), luego el catálogo de planes modulares y cobro/webhook en MercadoPago, después el embudo de registro + onboarding adaptativo, seguido de la limpieza de pantallas compartidas con atributos gastronómicos editables en Catálogo y Carta QR pública, y por último los widgets de inicio del Dashboard sin lecturas innecesarias de Marketing.

---

## Architecture Decisions

1. **Rutas limpias `/panel/*` mediante rewrite en `src/middleware.ts`**:
   - *Razón*: Evita mover físicamente 40+ archivos dentro de `src/app/automatizacion-rrss/panel` (lo que dispararía regresiones de imports relativos), mientras expone URLs limpias `/panel/*` en todos los subdominios y mantiene 100% vivas las URLs legacy `/automatizacion-rrss/panel/*`.
2. **Fuente única de verdad de rutas y permisos (`src/lib/panel-routes.ts`)**:
   - *Razón*: Tanto el sidebar (`layout.tsx`), `ModuleGuard.tsx`, `EcosystemClientHub.tsx`, `login/page.tsx` como el checkout de MercadoPago consumen el mismo mapa de rutas y reglas ruta→módulo, evitando desincronizaciones.
3. **Bloqueo defensivo en dos capas (UI + API)**:
   - *Razón*: `ModuleGuard.tsx` en `layout.tsx` bloquea toda ruta de módulo no contratado con un aviso claro y 2 salidas (`/panel/planes` y módulo principal), y `server-module-guard.ts` valida el acceso en los Route Handlers críticos para que nadie pueda saltarse la UI vía HTTP.
4. **Planes modulares centralizados en `src/lib/plans.ts` con override en Firestore (`system_config/plans`)**:
   - *Razón*: Unifica `planes/page.tsx`, `confirmar-plan/page.tsx`, `api/payments/mercadopago/route.ts`, `api/payments/create-preference/route.ts` y `api/webhooks/mercadopago/route.ts` en una sola definición que incluye `includedModules: ContractedModules`. Al aprobarse un pago, el webhook activa tanto `plan` como `contractedModules`.
5. **Atributos gastronómicos flexibles y editables (`src/lib/catalog-gastro.ts`)**:
   - *Razón*: Modela `available?: boolean` y `gastroAttributes?: GastroAttribute[]` por producto + `customGastroAttributes?: GastroAttribute[]` en el perfil del negocio, permitiendo al usuario agregar, editar o eliminar libremente etiquetas/atributos propios sin ensuciar el catálogo de clientes que solo usan Marketing.

---

## Dependency Graph

```text
[T1] panel-routes.ts + middleware.ts (/panel/* rewrites)
  │
  ├──▶ [T2] ModuleGuard.tsx + layout.tsx + EcosystemClientHub + menu-qr origin fix
  │
  ├──▶ [T3] server-module-guard.ts + protección de endpoints API críticos
  │
  └──▶ [T4] plans.ts (planes modulares + includedModules)
         │
         ├──▶ [T5] MercadoPago checkout + create-preference + webhook (activa contractedModules)
         │      │
         │      └──▶ [T6] confirmar-plan + panel/planes + landings (/menu, /fideliza, /marketing)
         │
         └──▶ [T7] module-onboarding.ts + registro + login + onboarding adaptativo

[T8] catalog-gastro.ts + ProfileContext + api/catalogo + api/public/menu/[id]
  │
  └──▶ [T9] GastroAttributesEditor.tsx + panel/catalogo (sin ruido Marketing) + menu/[id] público

[T10] panel/configuracion (ocultar Tabs de Marketing si !marketing)

[T11] QrHomeWidget + FidelizaHomeWidget + panel/page.tsx (sin fetch de posts si !marketing)
```

---

## Phased Execution Plan

### Fase 1: Rutas Limpias `/panel/*` y Guardas de Acceso (Frontend + Backend)
- **Task 1**: Helper `src/lib/panel-routes.ts` + tests + rewrites `/panel/*` en `src/middleware.ts` + `primaryRoute` limpio en `src/lib/saas-modules.ts`.
- **Task 2**: Componente `ModuleGuard.tsx` (aviso + 2 opciones: Planes o Módulo principal) integrado en `layout.tsx`, actualización de enlaces en `layout.tsx` y `EcosystemClientHub.tsx`, y limpieza del fallback legacy en `menu-qr/page.tsx`.
- **Task 3**: Helper `src/lib/server-module-guard.ts` + tests + aplicación en endpoints API críticos de Marketing y Fidelización.

### Checkpoint 1 (Tras Tasks 1–3)
- [ ] `npm test` pasa en verde (incluyendo `panel-routes.test.ts`, `saas-modules.test.ts`, `server-module-guard.test.ts`).
- [ ] `npx tsc --noEmit` sin errores nuevos.
- [ ] Navegar por `/panel/*` y `/automatizacion-rrss/panel/*` funciona en ambos casos; entrar directo a una ruta no contratada muestra el mensaje con las 2 opciones (Planes / Módulo principal).

---

### Fase 2: Planes Modulares, Checkout MercadoPago y Embudo Registro/Onboarding
- **Task 4**: Unificación de planes modulares (`carta_qr`, `fideliza`, `qr_fideliza`, `presencia`, `esencial`, `crecimiento`, `piloto_automatico`, `free`) con `includedModules` en `src/lib/plans.ts` + `src/lib/plans.test.ts`.
- **Task 5**: Integración de planes modulares y `contractedModules` en `api/payments/mercadopago/route.ts`, `api/payments/create-preference/route.ts` y `api/webhooks/mercadopago/route.ts`.
- **Task 6**: Actualización de `confirmar-plan/page.tsx`, `panel/planes/page.tsx` y CTAs de las 3 landings (`/menu`, `/fideliza`, `/marketing`) para alinear `?module=` y `?plan=`.
- **Task 7**: `src/lib/module-onboarding.ts` + tests + adaptación de `registro/page.tsx`, `login/page.tsx` y `onboarding/page.tsx` según módulo de origen.

### Checkpoint 2 (Tras Tasks 4–7)
- [ ] `npm test` pasa en verde (incluyendo `plans.test.ts` y `module-onboarding.test.ts`).
- [ ] `npm run build` compila limpio.
- [ ] Registro desde `/menu` y `/fideliza` persiste `contractedModules` correctos, ejecuta onboarding corto sin preguntas de redes y aterriza en su módulo limpio (`/panel/menu-qr` o `/panel/fidelizacion`).

---

### Fase 3: Pantallas Compartidas, Catálogo Gastronómico Editable y Dashboard Modular
- **Task 8**: Modelo y API de atributos gastronómicos editables (`src/lib/catalog-gastro.ts` + tests, `ProfileContext.tsx`, `api/catalogo/route.ts`, `api/public/menu/[id]/route.ts`).
- **Task 9**: `GastroAttributesEditor.tsx` (agregar/editar/eliminar atributos + switch Disponible/Agotado) integrado en `panel/catalogo/page.tsx` (ocultando controles de Marketing si `!marketing`) y visualización en la carta pública `src/app/menu/[id]/page.tsx`.
- **Task 10**: Limpieza modular de **Mi Negocio** (`panel/configuracion/page.tsx`) ocultando `TabConexiones` y `TabIdentidadVisual` cuando `!contractedModules.marketing`.
- **Task 11**: `QrHomeWidget.tsx` + `FidelizaHomeWidget.tsx` + refactor en `panel/page.tsx` para evitar ejecutar hooks de posts/cuotas cuando `!contractedModules.marketing`.

### Checkpoint 3 (Cierre Completo)
- [ ] `npm test`, `npx tsc --noEmit` y `npm run build` en verde.
- [ ] Recorrido manual completo en los 4 perfiles (`only_qr`, `only_fideliza`, `only_marketing`, `full_ecosystem` + legacy).
- [ ] Verificación de reglas de `AGENTS.md` en todos los textos nuevos.

---

## Parallelization Opportunities

- **Secuencial obligatorio**: `Task 1 → Task 2`, `Task 4 → Task 5 → Task 6`, `Task 8 → Task 9`.
- **Seguro para paralelizar después de Task 1**:
  - `Task 3` (guarda backend) en paralelo con `Task 2` (UI guard).
  - `Task 8–9` (Catálogo gastronómico), `Task 10` (Mi Negocio) y `Task 11` (Widgets de inicio) son independientes entre sí y del bloque de pagos (`Task 4–7`).

---

## Risks and Mitigations

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Discrepancia de precios entre las landings actuales (`$49.990` en Crecimiento) y `plans.ts` legacy (`$99.990` en Crecimiento) | Alto | Mantener los montos configurables desde Firestore `system_config/plans` y confirmar la tabla exacta de precios CLP con el dueño antes de ejecutar Task 4/5. |
| Romper el login/OAuth callback de Meta, TikTok o LinkedIn que redirige a `/automatizacion-rrss/panel/configuracion` | Alto | Nunca eliminar las rutas físicas bajo `/automatizacion-rrss/panel/*`; el rewrite `/panel/*` es aditivo y ambos paths conviven sin fricción. |
| Consultas o botones rotos en cuentas legacy sin `contractedModules` en Firestore | Alto | Usar siempre `resolveContractedModules` tanto en frontend (`ProfileContext`) como en backend (`server-module-guard.ts`) con tests dedicados de retrocompatibilidad. |
| Bloquear accidentalmente a administradores generales al entrar a módulos o APIs | Medio | `isGeneralAdmin` siempre retorna acceso completo (`{ marketing: true, qr: true, fideliza: true }`) tanto en `ModuleGuard` como en `server-module-guard.ts`. |
| Saturar `catalogo/page.tsx` (1,213 líneas) con más estado inline | Medio | Extraer la edición de atributos gastronómicos y disponibilidad al componente aislado `GastroAttributesEditor.tsx` + helpers puros en `src/lib/catalog-gastro.ts`. |

---

## Tabla Oficial de Precios y Límites (Aprobada)

Todos los precios son en **CLP mensuales (IVA incluido)** y admiten override dinámico desde Firestore `system_config/plans` (permitiendo apagar el descuento de lanzamiento sin redesplegar):

| Plan ID | Nombre comercial | Módulos incluidos | Redes / Posteos mensuales | Precio Lista | Precio Lanzamiento (Cobro actual) |
|---|---|---|---|---|---|
| `free` | Prueba 7 Días | Según módulo de registro | 2 redes · 5 posteos · 5 diseños | `$0` | `$0` |
| `carta_qr` | Plan Carta Digital | Solo Carta QR | N/A | `$14.990` | `$14.990` |
| `fideliza` | Plan Fideliza | Solo Fideliza | N/A | `$19.990` | `$19.990` |
| `qr_fideliza` | Combo Local (Carta QR + Fideliza) | Carta QR + Fideliza | N/A | `$34.980` | `$29.990` |
| `esencial` *(alias `presencia`)* | Marketing Esencial | Solo Marketing | **2 redes** a elección · **12 posteos** · 15 diseños · 4 Reels | `$59.990` | **`$49.990`** *(Lanzamiento)* |
| `crecimiento` ⭐ | Marketing Crecimiento | Marketing + Carta QR + Fideliza | **4 redes** · **30 posteos** · 45 diseños · 15 Reels | `$99.990` | **`$89.990`** *(Lanzamiento)* |
| `escala` | Marketing Escala | Marketing + Carta QR + Fideliza | **Todas (7 redes)** · **60 posteos** · 100 diseños · 30 Reels · 2 marcas | `$159.990` | **`$149.990`** *(Lanzamiento)* |
| `piloto_automatico` | Servicio VIP Done-With-You *(aparte)* | Marketing + Carta QR + Fideliza | Todas (7 redes) · 60+ posteos · 120 diseños · 2 sesiones Zoom | `$349.990` | `$249.990` |

> **Regla de Cuota (`src/lib/quota.ts`)**: 1 posteo = **1 pieza publicada** (sin multiplicar por `networks.length`), validando por separado el tope `maxConnectedNetworks` (`2` / `4` / `7`) al conectar redes o seleccionar canales.
