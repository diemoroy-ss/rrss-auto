# Task Breakdown: Consolidación de la Separación Modular

> **Plan de referencia:** [tasks/plan.md](./plan.md)  
> **Spec de referencia:** [tasks/spec-separacion-modular.md](./spec-separacion-modular.md)  
> **Estado:** Todas las tareas de implementación (Tasks 1–11) completadas y verificadas con `npm test` (56/56) y `npx tsc --noEmit` (0 errores).

---

## Fase 1: Rutas Limpias `/panel/*` y Guardas de Acceso

### Task 1: Helper de rutas limpias `panel-routes.ts` y rewrites `/panel/*` en `middleware.ts`
- [x] `getPanelSubpath`, `toCleanPanelPath`, `toLegacyPanelPath`, `getRequiredModuleForPath`, `canAccessPanelPath` e `isPanelLinkActive` implementados en `src/lib/panel-routes.ts`
- [x] `src/middleware.ts` reescribe `/panel` y `/panel/:path*` en dominio raíz y subdominios (`app.`, `menu.`, `fideliza.`, `marketing.`)
- [x] `SAAS_MODULES_CATALOG.*.primaryRoute` y `getPrimaryModuleRoute` actualizados a `/panel`, `/panel/menu-qr` y `/panel/fidelizacion`
- [x] Tests pasan: `src/lib/panel-routes.test.ts` (15/15) y `src/lib/saas-modules.test.ts` (9/9)

### Task 2: `ModuleGuard.tsx` (aviso + 2 salidas) y navegación limpia en `layout.tsx`, `EcosystemClientHub` y `menu-qr`
- [x] `src/components/panel/ModuleGuard.tsx` bloquea rutas fuera del plan mostrando aviso claro + 2 salidas (**Ver Planes** y **Volver a módulo principal**)
- [x] `layout.tsx` y `EcosystemClientHub.tsx` migrados a `PANEL_ROUTES` (`/panel/*`) y `ModuleGuard` integrado
- [x] Fallback legacy `rrss.santisoft.cl` reemplazado por `https://menu.socialpilot.cl` en `menu-qr/page.tsx`

### Task 3: Guarda de módulo en backend (`server-module-guard.ts`) para endpoints críticos
- [x] `src/lib/server-module-guard.ts` + `src/lib/server-module-guard.test.ts` (6/6) implementados
- [x] Aplicado en `api/publish-now/route.ts`, `api/publish-story/route.ts` y `api/ai/generate-strategy/route.ts`

### Checkpoint 1
- [x] `npm test` en verde
- [x] `npx tsc --noEmit` sin errores

---

## Fase 2: Planes Modulares, MercadoPago y Embudo Registro/Onboarding

### Task 4: Catálogo unificado de planes modulares (3 tiers Marketing + Locales) y conteo transparente en `quota.ts`
- [x] `src/lib/plans.ts` + `src/lib/plans.test.ts` (8/8): Locales (`carta_qr` `$14.990`, `fideliza` `$19.990`, `qr_fideliza` `$29.990`), 3 tiers Marketing con Precio Lista y Precio Lanzamiento (`esencial` `$59.990`→`$49.990`, `crecimiento` `$99.990`→`$89.990`, `escala` `$159.990`→`$149.990`) y VIP (`piloto_automatico` `$249.990`)
- [x] `src/lib/quota.ts` y `src/lib/quota-admin.ts` actualizados a conteo transparente **1 pieza = 1 posteo** y bug de `forceAdminAll` en `quota-admin.ts` corregido

### Task 5: Checkout y Webhook de MercadoPago con activación automática de `contractedModules`
- [x] `api/payments/mercadopago/route.ts` y `api/payments/create-preference/route.ts` unificados con `PLAN_CONFIGS` y back URLs limpias `/panel/planes/*`
- [x] `api/webhooks/mercadopago/route.ts` detecta todos los nuevos planes (incluido `escala`, `carta_qr`, `fideliza`, `qr_fideliza`) y escribe `plan` + `contractedModules` en usuario y perfil principal

### Task 6A: Planes modulares con descuento de lanzamiento en `confirmar-plan`, `/panel/planes` y `PricingPlans.tsx`
- [x] `PricingPlans.tsx`, `confirmar-plan/page.tsx` y `panel/planes/page.tsx` actualizados con los 3 tiers Marketing (lista tachado + lanzamiento), planes locales y banner contextual desde `ModuleGuard` (`?modulo=`)

### Task 6B: Alinear precios, lanzamiento y CTAs en las 3 landings (`/menu`, `/fideliza`, `/marketing`)
- [x] `/menu`, `/fideliza` y `/marketing` alineados con los montos oficiales/lanzamiento y CTAs con `?module=...&plan=...`

### Task 7: Registro, Login y Onboarding adaptativo por módulo
- [x] `src/lib/module-onboarding.ts` + `src/lib/module-onboarding.test.ts` (5/5)
- [x] `src/components/onboarding/LocalModuleOnboarding.tsx` (onboarding corto sin preguntas de redes para Carta QR / Fideliza / Combo Local)
- [x] `registro/page.tsx`, `onboarding/page.tsx` y `login/page.tsx` actualizados con persistencia de `contractedModules` y redirecciones limpias a `getPrimaryModuleRoute`

### Checkpoint 2
- [x] `npm test` en verde (52/52)
- [x] `npx tsc --noEmit` sin errores

---

## Fase 3: Pantallas Compartidas, Catálogo Gastronómico Editable y Dashboard Modular

### Task 8: Modelo y API de disponibilidad + atributos gastronómicos editables
- [x] `src/lib/catalog-gastro.ts` + `src/lib/catalog-gastro.test.ts` (4/4)
- [x] `ProfileContext.tsx`, `api/catalogo/route.ts` y `api/public/menu/[id]/route.ts` extendidos con `available`, `gastroAttributes` y `customGastroAttributes`

### Task 9: Editor de atributos gastronómicos en Catálogo + vista en Carta QR pública
- [x] `src/components/panel/GastroAttributesEditor.tsx` (switch *Disponible / Agotado* + agregar, editar y eliminar atributos/etiquetas del producto y del negocio)
- [x] `panel/catalogo/page.tsx` oculta controles de Marketing cuando `!contractedModules.marketing` e integra `GastroAttributesEditor` cuando `contractedModules.qr`
- [x] `src/app/menu/[id]/page.tsx` muestra badge *Agotado* y los atributos gastronómicos en cada plato

### Task 10: Limpieza modular en Mi Negocio (`/panel/configuracion`)
- [x] `panel/configuracion/page.tsx` oculta `TabConexiones` y `TabIdentidadVisual` cuando `!contractedModules.marketing` y redirige tabs no permitidos a `'marca'`

### Task 11: Widgets operativos de Carta QR y Fideliza + inicio eficiente en `/panel`
- [x] `useDashboardPosts.ts` y `useQuota.ts` aceptan `enabled` para omitir lecturas de posts/cuotas de Marketing cuando `!contractedModules.marketing`
- [x] `QrHomeWidget.tsx` y `FidelizaHomeWidget.tsx` creados e integrados en `panel/page.tsx`

### Checkpoint 3: Verificación Final
- [x] `npm test` — 8 suites, 56/56 tests en verde
- [x] `npx tsc --noEmit` — 0 errores de tipos
- [x] `npm run build` — compilación de producción exitosa (149 rutas + Middleware 27.6 kB)
- [ ] Verificación manual en navegador por perfil (`only_qr`, `only_fideliza`, `only_marketing`, `full_ecosystem` y cuenta legacy)


---

## Fase 4: Rediseño Anti-Slop Hallmark de las 3 Landings
- [x] Skill `.agents/skills/hallmark/SKILL.md` documentado con principios de diseño anti-slop de Nutlope/hallmark.
- [x] Rediseño de `src/app/marketing/page.tsx` (Estudio de Creación / Editorial, tipografía estructurada, tablero de producción en vivo, eliminación de `transition: all`, `overflow-x: clip`, copy humano centrado en "nuestros agentes").
- [x] Rediseño de `src/app/menu/page.tsx` (Hospitalidad Cálida / Carta Impresa de Bistró, simulador cocina-a-mesa en vivo, eliminación de muletillas de IA y bullets genéricos).
- [x] Rediseño de `src/app/fideliza/page.tsx` (Comercio de Barrio / Pase de Sellos Táctil, cuadrícula de perforaciones, control de caja y billetera digital preservada al 100%).
- [x] Verificación técnica: `npx tsc --noEmit` (0 errores), `npm test` (56/56 tests pasando) y `npm run build` (149 rutas estáticas y dinámicas compiladas).
