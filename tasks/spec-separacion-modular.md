# Spec: Consolidación de la Separación Modular (Marketing, Carta QR y Fideliza)

> **Estado:** Fase 4 — Implementada y verificada (`npm test` 56/56 + `tsc --noEmit` 0 errores)  
> **Fecha:** 2026-11-18  
> **Workflow:** `SPECIFY` (✅) → `PLAN` (✅) → `TASKS` (✅) → `IMPLEMENT` (✅)

---

## Decisiones Cerradas con el Usuario

1. **Planes y MercadoPago incluidos en el alcance**: Sí. Se unifica la escalera comercial completa en `src/lib/plans.ts`, `confirmar-plan`, `planes`, `PricingPlans.tsx`, las 3 landings (`/menu`, `/fideliza`, `/marketing`) y los endpoints/webhooks de MercadoPago:
   - **Módulos en Local**:
     - `carta_qr` (Solo Carta QR): `$14.990 CLP/mes`
     - `fideliza` (Solo Fideliza): `$19.990 CLP/mes`
     - `qr_fideliza` (Combo Local: Carta QR + Fideliza): `$29.990 CLP/mes` (lista `$34.980`)
   - **3 Planes de SocialPilot Marketing** (diferenciados por **cantidad de redes conectadas** + **posteos/piezas mensuales**, con **Precio Lista** y **Precio Lanzamiento** configurable vía `system_config/plans`):
     - `esencial` (alias `presencia`, `starter`) — **Marketing Esencial**: Hasta **2 redes** a elección · **12 posteos/mes** · 15 diseños · 4 guiones Reels · Solo Marketing · Lista `$59.990` → **Lanzamiento `$49.990 CLP/mes`**
     - `crecimiento` (alias `growth`, `pro`, `elite`) — **Marketing Crecimiento ⭐**: Hasta **4 redes** (IG, FB, TikTok, LinkedIn) · **30 posteos/mes** · 45 diseños · 15 Reels/videos · Incluye **Carta QR + Fideliza** · Lista `$99.990` → **Lanzamiento `$89.990 CLP/mes`**
     - `escala` — **Marketing Escala**: **Todas las redes** (hasta 7: IG, FB, TikTok, LinkedIn, Google Negocio, YouTube, X) · **60 posteos/mes** · 100 diseños · 30 Reels/videos · Hasta 2 marcas · Incluye **Carta QR + Fideliza** · Lista `$159.990` → **Lanzamiento `$149.990 CLP/mes`**
   - **Servicio VIP Aparte**: `piloto_automatico` (Done-With-You con sesiones ejecutivas): `$249.990 CLP/mes` (lista `$349.990`, los 3 módulos).
   - **Conteo transparente de cuota (`src/lib/quota.ts`)**: 1 publicación = **1 pieza de contenido** (no multiplicada por `networks.length`), aplicando aparte el tope `maxConnectedNetworks` del plan (`2` / `4` / `7`).
   - El webhook de MercadoPago asigna automáticamente tanto `plan` como `contractedModules` al aprobarse el pago/suscripción.
2. **Rutas limpias `/panel/*` vía rewrite**: Se mantiene la carpeta física en `src/app/automatizacion-rrss/panel` para evitar mover 40+ archivos de golpe y se expone `/panel` y `/panel/:path*` mediante `src/middleware.ts` + helper central `src/lib/panel-routes.ts`. Todas las URLs legacy `/automatizacion-rrss/panel/*` siguen funcionando sin 404.
3. **Catálogo adaptable + campos gastronómicos editables por el usuario**:
   - Los controles exclusivos de Marketing (`includePriceInCopy`, `keepOriginalPhoto`, `fontStyle`, `promoImageMode`) solo se muestran cuando `contractedModules.marketing === true`.
   - Para negocios con **Carta QR** (o que habiliten atributos de carta), se agregan campos gastronómicos editables: switch de disponibilidad (*Disponible / Agotado*) y un gestor de **atributos/etiquetas personalizables** donde el usuario puede **agregar, editar o eliminar** sus propios atributos/etiquetas (ej. *Vegetariano*, *Sin Gluten*, *Picante*, *Tiempo prep: 15 min*, *Para compartir*) tanto a nivel de ítem como en sus sugerencias rápidas del negocio, reflejándose en la Carta QR pública (`/menu/[id]`).
4. **Comportamiento de `ModuleGuard` en rutas no contratadas**: Cuando un usuario accede por URL directa a un módulo fuera de su plan, se muestra un mensaje claro indicando que **el módulo/sitio ingresado no está dentro de su plan actual**, ofreciendo exactamente **2 acciones principales**:
   - **Ver planes / Activar módulo** (`/panel/planes`)
   - **Volver a mi módulo principal** (ruta primaria resuelta según sus módulos activos)

---

## Supuestos Base (Assumptions)

1. **Arquitectura mono-repo Next.js 14 + Firebase**: Los 3 productos (**SocialPilot Marketing**, **SocialPilot Carta QR** y **SocialPilot Fideliza**) siguen viviendo en el mismo despliegue, compartiendo cuenta, `profiles` y el Catálogo Central (`catalogo`).
2. **Retrocompatibilidad garantizada**:
   - Cuentas antiguas sin `contractedModules` mantienen su resolución actual vía `resolveContractedModules`.
   - Enlaces públicos ya impresos en QR (`/menu/[id]`, `/fideliza/[id]`, `/fideliza/caja`, `/m/[id]`) no cambian de formato ni se rompen.
3. **Precios base y override dinámico en Firestore**:
   - En la auditoría se detectó una diferencia entre los precios publicados en las nuevas landings (`/menu`: Carta QR `$14.990`, Crecimiento `$49.990`; `/marketing`: Presencia `$29.990`, Crecimiento `$49.990`; `/fideliza`: Crecimiento `$49.990`) y los valores antiguos de `src/lib/plans.ts` (`esencial` `$59.990`, `crecimiento` `$99.990`, `piloto_automatico` `$249.990`).
   - Se unifica el catálogo de planes en `src/lib/plans.ts` con soporte para lectura dinámica desde Firestore `system_config/plans` (patrón ya usado en `src/app/api/payments/mercadopago/route.ts`), dejando claramente definidos los montos de cada plan modular antes de desplegar a producción.
4. **Cero nuevas dependencias externas**: Todo se implementa con Next.js 14, React 18, TypeScript, Tailwind CSS, Firebase Auth/Firestore, MercadoPago SDK existente y Vitest.
5. **Reglas de comunicación (`AGENTS.md`)**: Español LATAM directo ("tú a tú"), sin muletillas robóticas, refiriéndose siempre a **nuestros agentes** / **equipo de agentes especializados**.

---

## 1. Objective

Consolidar la separación real —en rutas, permisos, planes/cobros, onboarding, pantallas compartidas y dashboard— de los 3 productos del ecosistema (**SocialPilot Marketing**, **SocialPilot Carta QR** y **SocialPilot Fideliza**) para que cualquier combinación contratada funcione como un producto enfocado, seguro y coherente, manteniendo el **Catálogo Central** como puente único sin duplicar datos.

### Historias de Usuario Clave

1. **Cliente Solo Carta QR**: Me registro desde `/menu` (`?module=qr&plan=carta_qr`), paso por un onboarding corto de local (nombre, rubro, WhatsApp, tema visual), entro a `/panel/menu-qr`, administro platos con switch *Disponible/Agotado* y mis propios atributos gastronómicos editables (agregando o eliminando libremente), y si intento abrir `/panel/crear` veo el aviso de módulo fuera de plan con botones a **Planes** o **Ir a Carta QR**.
2. **Cliente Solo Fideliza**: Me registro desde `/fideliza` (`?module=fideliza&plan=fideliza`), configuro mi programa de sellos/puntos y PIN de caja en un onboarding directo, pago o pruebo el plan de Fideliza en MercadoPago, y al entrar a `/panel` veo mis métricas de miembros, canjes y acceso a la Terminal de Caja sin ruido de redes sociales.
3. **Cliente Solo Marketing**: Contrato `presencia` o `esencial`, veo únicamente las herramientas de Marketing + Mi Negocio (con conexiones OAuth) + Catálogo (con controles de fotografía/copy para nuestros agentes). Al intentar abrir `/panel/menu-qr` o `/panel/fidelizacion`, `ModuleGuard` muestra el aviso de plan con opciones a **Planes** o **Volver a Marketing**.
4. **Cliente Multi-Módulo (combos o ecosistema completo)**: Trabajo bajo `/panel/*`, cargo cada producto una sola vez en el Catálogo Central y el webhook de MercadoPago activa automáticamente todos los módulos incluidos en el plan pagado.
5. **Administrador General**: Conservo acceso irrestricto a los 3 módulos, Laboratorio Demo y Consola Admin.

---

## 2. Tech Stack & Commands

- **Framework**: Next.js `14.2.3` (App Router) + React `18.2.0` + TypeScript `5.x`
- **Estilos**: Tailwind CSS `4.2.2`
- **Auth & DB**: Firebase Auth + Firestore + Firebase Storage (`firebase` `10.x`, `firebase-admin` `13.7.x`)
- **Pagos**: `mercadopago` `2.12.0` (Preferences + PreApprovals + Webhook)
- **Testing**: Vitest `4.1.10` + Testing Library (`@testing-library/react`, `jsdom`)

### Comandos Ejecutables

```bash
# Servidor local de desarrollo (puerto 3003)
npm run dev

# Suite de tests unitarios (Vitest)
npm test

# Suite de tests enfocada (ejemplo)
npx vitest run src/lib/panel-routes.test.ts

# Verificación estática de tipos (obligatoria porque next.config.mjs tiene ignoreBuildErrors: true)
npx tsc --noEmit

# Linter
npm run lint

# Build de producción
npm run build
```

---

## 3. Project Structure

### Archivos Nuevos

```text
src/
├── lib/
│   ├── panel-routes.ts                    # Rutas limpias (/panel/*), mapa ruta→módulo, normalización legacy y canAccessPanelPath
│   ├── panel-routes.test.ts               # Tests unitarios de rutas y permisos por ruta
│   ├── module-onboarding.ts               # Resolución de ?module/?plan → contractedModules iniciales + definición de pasos de onboarding por módulo
│   ├── module-onboarding.test.ts          # Tests unitarios de registro/onboarding modular
│   ├── catalog-gastro.ts                  # Tipos, sanitización y helpers para atributos gastronómicos editables + disponibilidad
│   ├── catalog-gastro.test.ts             # Tests unitarios de atributos gastronómicos (agregar, editar, eliminar, normalizar)
│   ├── server-module-guard.ts             # Helper server-side (Firebase Admin) para validar acceso de módulo en Route Handlers (/api/*)
│   ├── server-module-guard.test.ts        # Tests unitarios de la guarda backend
│   └── plans.test.ts                      # Tests unitarios de catálogo de planes modulares, aliases y módulos incluidos
└── components/
    └── panel/
        ├── ModuleGuard.tsx                # Bloqueo visual con aviso de módulo fuera de plan + 2 CTAs (Ir a Planes / Ir a Módulo Principal)
        ├── GastroAttributesEditor.tsx     # Subcomponente editable para agregar, editar y eliminar atributos/etiquetas gastronómicas + switch Disponible/Agotado
        ├── QrHomeWidget.tsx               # Widget operativo de inicio para Carta QR (productos activos/agotados, categorías, link público, QR)
        └── FidelizaHomeWidget.tsx         # Widget operativo de inicio para Fideliza (miembros, sellos/canjes, código comercio, acceso a Caja)
```

### Archivos Existentes a Modificar

```text
src/
├── middleware.ts                                                # Rewrite /panel y /panel/:path* → /automatizacion-rrss/panel/:path* en dominio principal y subdominios
├── contexts/ProfileContext.tsx                                  # Extender CatalogoItem (available, gastroAttributes) y BusinessProfile (customGastroAttributes)
├── lib/
│   ├── saas-modules.ts                                          # Actualizar primaryRoute a rutas limpias /panel/*
│   ├── saas-modules.test.ts                                     # Actualizar expectativas de primaryRoute a /panel/*
│   └── plans.ts                                                 # Incorporar planes modulares (carta_qr, fideliza, qr_fideliza, presencia, esencial, crecimiento, piloto_automatico) + includedModules
├── app/
│   ├── menu/page.tsx                                            # Estandarizar CTAs (?module=qr&plan=carta_qr / ?plan=crecimiento)
│   ├── fideliza/page.tsx                                        # Estandarizar CTAs (?module=fideliza&plan=fideliza / ?plan=crecimiento) y tarjeta de plan individual Fideliza
│   ├── marketing/page.tsx                                       # Estandarizar CTAs (?module=marketing&plan=presencia / ?plan=crecimiento)
│   ├── registro/page.tsx                                        # Persistir contractedModules iniciales según ?module/?plan y pasar contexto a /onboarding
│   ├── onboarding/page.tsx                                      # Wizard adaptativo: Marketing (completo) vs Carta QR / Fideliza (corto y sin redes)
│   ├── login/page.tsx                                           # Redirigir a ruta primaria limpia según módulos contratados
│   ├── confirmar-plan/page.tsx                                  # Soportar checkout para los nuevos planes modulares desde PLAN_CONFIGS
│   ├── menu/[id]/page.tsx                                       # Renderizar badge de Agotado y atributos gastronómicos editables en la carta pública
│   ├── api/
│   │   ├── catalogo/route.ts                                    # Persistir y retornar available y gastroAttributes
│   │   ├── public/menu/[id]/route.ts                            # Incluir available y gastroAttributes en la respuesta pública del menú
│   │   ├── payments/mercadopago/route.ts                        # Usar rutas limpias en back_urls y pasar módulos del plan en metadata/external_reference
│   │   ├── payments/create-preference/route.ts                  # Unificar con PLAN_CONFIGS (eliminar precios hardcodeados legacy)
│   │   ├── webhooks/mercadopago/route.ts                        # Activar plan + contractedModules (en usuario y perfil principal) al aprobar pago/suscripción
│   │   └── ai/* & fideliza/* (endpoints críticos por módulo)    # Aplicar server-module-guard en endpoints de generación/fidelización autenticados
│   └── automatizacion-rrss/panel/
│       ├── layout.tsx                                           # Links a /panel/* + ModuleGuard centralizado por pathname
│       ├── page.tsx                                             # Evitar fetch de posts/cuotas si !marketing; mostrar QrHomeWidget y FidelizaHomeWidget
│       ├── configuracion/page.tsx                               # Mostrar TabConexiones y TabIdentidadVisual solo si contractedModules.marketing === true
│       ├── catalogo/page.tsx                                    # Ocultar campos de Marketing si !marketing; integrar GastroAttributesEditor y switch Disponible/Agotado
│       ├── menu-qr/page.tsx                                     # Reemplazar fallback legacy rrss.santisoft.cl por https://menu.socialpilot.cl
│       └── planes/page.tsx                                      # Mostrar planes individuales por módulo + combos + botón de activación directa
└── components/panel/EcosystemClientHub.tsx                      # Actualizar enlaces a /panel/*
```

---

## 4. Code Style

Seguimos TypeScript estricto en `src/lib/`, funciones puras testeables con Vitest y componentes React modulares sin inflar páginas existentes.

### Ejemplo de Estilo Esperado (`src/lib/catalog-gastro.ts`)

```ts
export interface GastroAttribute {
  id: string;
  label: string;
  value?: string;
  icon?: string;
}

export const DEFAULT_GASTRO_SUGGESTIONS: readonly GastroAttribute[] = [
  { id: 'destacado', label: 'Destacado', icon: '⭐' },
  { id: 'vegetariano', label: 'Vegetariano', icon: '🥗' },
  { id: 'vegano', label: 'Vegano', icon: '🌱' },
  { id: 'sin_gluten', label: 'Sin Gluten', icon: '🌾' },
  { id: 'picante', label: 'Picante', icon: '🌶️' },
  { id: 'para_compartir', label: 'Para compartir', icon: '🍽️' },
];

export function sanitizeGastroAttributes(raw: unknown): GastroAttribute[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: GastroAttribute[] = [];

  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const label = String((entry as any).label || '').trim().slice(0, 40);
    if (!label) continue;
    const normalizedKey = label.toLowerCase();
    if (seen.has(normalizedKey)) continue;
    seen.add(normalizedKey);

    const id =
      String((entry as any).id || '')
        .trim()
        .slice(0, 40) || normalizedKey.replace(/[^a-z0-9]+/g, '_');
    const value = String((entry as any).value || '').trim().slice(0, 60) || undefined;
    const icon = String((entry as any).icon || '').trim().slice(0, 8) || undefined;

    result.push({ id, label, ...(value ? { value } : {}), ...(icon ? { icon } : {}) });
    if (result.length >= 12) break;
  }

  return result;
}
```

---

## 5. Testing Strategy

- **Unit Tests (Vitest — `npm test`)**:
  - `src/lib/panel-routes.test.ts`: rewrite/normalización `/panel/*` y `/automatizacion-rrss/panel/*`, resolución ruta→módulo y `canAccessPanelPath` para las 7 combinaciones + admin.
  - `src/lib/plans.test.ts`: normalización de todos los plan IDs (`carta_qr`, `fideliza`, `qr_fideliza`, `presencia`, `esencial`, `crecimiento`, `piloto_automatico`, `free` y aliases legacy), precios base y `includedModules`.
  - `src/lib/module-onboarding.test.ts`: mapeo de entrada `?module`/`?plan` → `contractedModules` y selección del conjunto de pasos del onboarding.
  - `src/lib/catalog-gastro.test.ts`: sanitización, deduplicación, agregado y eliminación de atributos gastronómicos editables.
  - `src/lib/server-module-guard.test.ts`: autorización server-side por módulo (bloqueo 403, permiso a contratado, admin general y fallback legacy).
  - `src/lib/saas-modules.test.ts`: actualizado a `primaryRoute` limpio `/panel/*`.
- **Typecheck & Build**:
  - `npx tsc --noEmit` sin errores nuevos.
  - `npm run build` exitoso.
- **Verificación Manual**:
  - Flujos E2E para perfiles `only_qr`, `only_fideliza`, `only_marketing`, `full_ecosystem` y cuenta legacy.

---

## 6. Boundaries

### Always Do
- Ejecutar `npm test` y `npx tsc --noEmit` tras cada tarea.
- Mantener compatibilidad total con cuentas legacy y URLs `/automatizacion-rrss/panel/*`.
- Validar acceso en frontend (`ModuleGuard`) y backend (`server-module-guard`).
- Respetar `AGENTS.md` (cero menciones a "IA" en copy hacia el usuario; usar "nuestros agentes").

### Ask First
- Confirmar los precios finales de producción si se desea sobrescribir los montos vigentes de `crecimiento` (`$49.990` en landings vs `$99.990` en `plans.ts`) o el precio exacto de *Solo Fideliza* y *Combo Carta QR + Fideliza* antes de habilitar cobro real en MercadoPago (`MP_ENV=prod`).
- Modificar reglas en `firestore.rules` o `storage.rules`.

### Never Do
- Romper URLs públicas de clientes (`/menu/[id]`, `/fideliza/[id]`, `/fideliza/caja`, `/m/[id]`).
- Exponer tokens OAuth o llaves de MercadoPago en código cliente.
- Eliminar tests existentes para forzar verde en la suite.
- Mover físicamente `src/app/automatizacion-rrss/panel` fuera de esta estrategia de rewrite.

---

## 7. Success Criteria

1. **Rutas `/panel/*` limpias**: Todo el panel navega por `/panel/*` (tanto en `socialpilot.cl` como en `app.`, `menu.`, `fideliza.`, `marketing.`) y cualquier enlace antiguo `/automatizacion-rrss/panel/*` sigue cargando sin 404.
2. **Bloqueo real con 2 salidas claras**: Entrar por URL directa a un módulo no contratado muestra `ModuleGuard` indicando que no está incluido en el plan actual, con botón a `/panel/planes` y botón a su módulo principal; los endpoints API protegidos responden `403`.
3. **Planes modulares y MercadoPago sincronizados**: `carta_qr`, `fideliza`, `qr_fideliza`, `presencia`, `esencial`, `crecimiento` y `piloto_automatico` están unificados en `src/lib/plans.ts`, `confirmar-plan`, `/panel/planes`, checkout y webhook de MercadoPago (el webhook activa `plan` y `contractedModules`).
4. **Onboarding adaptado al producto**: Quien entra desde `/menu` o `/fideliza` completa un onboarding breve sin preguntas de redes sociales; quien entra desde `/marketing` conserva el wizard completo.
5. **Pantallas compartidas limpias y Catálogo gastronómico editable**:
   - `/panel/configuracion` oculta `TabConexiones` y `TabIdentidadVisual` cuando `!contractedModules.marketing`.
   - `/panel/catalogo` oculta controles de Marketing cuando `!contractedModules.marketing` y permite activar/desactivar disponibilidad y agregar/editar/eliminar atributos gastronómicos personalizados que se visualizan en `/menu/[id]`.
6. **Dashboard inicial eficiente y útil**: Sin Marketing contratado, `/panel` no consulta posts/cuotas y muestra `QrHomeWidget` y/o `FidelizaHomeWidget` con datos reales.
7. **Suite y Build en verde**: `npm test`, `npx tsc --noEmit` (sin errores nuevos) y `npm run build` pasan correctamente.
