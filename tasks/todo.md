# Tareas: Gestión Delegada ("Administrado por Tenvika") y Colaboradores

Referencia: [spec-managed-accounts.md](file:///c:/Users/diemo/Desktop/Apps/santisoft-automatizacion/tasks/spec-managed-accounts.md) | [plan.md](file:///c:/Users/diemo/Desktop/Apps/santisoft-automatizacion/tasks/plan.md)

## Fase A: Dominio, Permisos y Reglas
- [ ] **A1. Extender roles en `src/lib/saas-modules.ts`**
  - Acceptance: `UserRole` incluye `'tenvika_admin'`; helper `isTenvikaAdmin(email, role)` disponible y testeado.
  - Verify: `npm test`
  - Files: `src/lib/saas-modules.ts`, `src/lib/saas-modules.test.ts`
- [ ] **A2. Crear `src/lib/delegated-access.ts` y sus tests unitarios**
  - Acceptance: Funciones puras `canAccessTargetAccount`, `canManageCollaborators`, `canManageBilling` + helper server `resolveAuthorizedTargetUser(adminDb, decodedToken, requestedTargetUid)` validado con tests.
  - Verify: `npm test`
  - Files: `src/lib/delegated-access.ts`, `src/lib/delegated-access.test.ts`
- [ ] **A3. Actualizar `firestore.rules` para `tenvika_admin` y colaboradores**
  - Acceptance: `isAdmin()` incluye `tenvika_admin` en cuentas con `managedByTenvika == true` y colaboradores en `collaboratorEmails` pueden leer/crear/editar en las colecciones del cliente (sin tocar campos de plan/rol).
  - Verify: Revisión manual de reglas (despliegue requiere confirmación previa).
  - Files: `firestore.rules`

## Fase B: Backend APIs
- [ ] **B1. Actualizar `/api/admin/users` para soportar `managedByTenvika` y rol `tenvika_admin`**
  - Acceptance: GET devuelve `managedByTenvika`, `managedByTenvikaAt`, `managedByTenvikaBy`; endpoint update permite activar/desactivar `managedByTenvika` y asignar rol `tenvika_admin` con registro en `admin_audit_logs`.
  - Verify: `npm run build`
  - Files: `src/app/api/admin/users/route.ts`, `src/app/api/admin/users/update/route.ts`
- [ ] **B2. Crear `/api/account/accessible/route.ts`**
  - Acceptance: Devuelve las cuentas delegadas accesibles para el usuario autenticado (clientes `managedByTenvika` si es `admin`/`tenvika_admin`, y cuentas donde aparece en `collaboratorEmails`).
  - Verify: `npm run build`
  - Files: `src/app/api/account/accessible/route.ts`
- [ ] **B3. Crear `/api/account/collaborators/route.ts` con invitación por correo**
  - Acceptance: GET/POST/DELETE de colaboradores para el dueño de cuenta o admin; al agregar por email, guarda en `collaborators` + `collaboratorEmails` y envía correo de invitación vía `nodemailer`.
  - Verify: `npm run build`
  - Files: `src/app/api/account/collaborators/route.ts`, `src/lib/email-collaborator.ts`

## Fase C: Contexto Global y UX de Cambio de Cuenta
- [ ] **C1. Extender `ProfileContext.tsx` con `effectiveUserId` y cuentas delegadas**
  - Acceptance: Expone `effectiveUserId`, `isDelegatedSession`, `delegatedAccountInfo`, `accessibleAccounts`, `switchToAccount(uid)`, `exitDelegatedAccount()`. Si un colaborador sin servicio propio inicia sesión, entra automáticamente a su cuenta delegada y hereda `planConfig`/`contractedModules` del cliente.
  - Verify: `npm run build`
  - Files: `src/contexts/ProfileContext.tsx`
- [ ] **C2. Actualizar `NetworkSwitcher.tsx` y crear `ManagedAccountBanner.tsx`**
  - Acceptance: `NetworkSwitcher` agrupa "Mis Cuentas", "Administradas por Tenvika" y "Compartidas conmigo". `ManagedAccountBanner` se muestra fijo en `panel/layout.tsx` cuando `isDelegatedSession === true` con botón "Volver a mi cuenta".
  - Verify: `npm run build`
  - Files: `src/components/NetworkSwitcher.tsx`, `src/components/panel/ManagedAccountBanner.tsx`, `src/app/automatizacion-rrss/panel/layout.tsx`

## Fase D: Propagación de `effectiveUserId` en Panel, APIs y OAuth
- [ ] **D1. Propagar `targetUserId` en flujos OAuth (`/api/social-auth/*`)**
  - Acceptance: Al conectar redes sociales desde una cuenta delegada, el `state` OAuth incluye `targetUserId` validado en servidor y guarda los tokens en el documento del cliente.
  - Verify: `npm run build`
  - Files: `src/app/automatizacion-rrss/panel/configuracion/TabConexiones.tsx`, rutas en `src/app/api/social-auth/`
- [ ] **D2. Propagar `effectiveUserId` en páginas y hooks principales del panel**
  - Acceptance: Dashboard, Crear, Estrategia, Catálogo, Configuración, Publicados y hooks (`useDashboardPosts`, `usePostActions`, `useQuota`) operan sobre `effectiveUserId` y envían `X-Target-User-Id` cuando aplica.
  - Verify: `npm test` y `npm run build`
  - Files: `src/hooks/useDashboardPosts.ts`, `src/hooks/usePostActions.ts`, `src/hooks/useQuota.ts` y páginas del panel

## Fase E: UI de Administración y Colaboradores
- [ ] **E1. UI en `/panel/admin` para "Administrado por Tenvika" y rol `tenvika_admin`**
  - Acceptance: Toggle visual + badge "Administrado por Tenvika" en la tabla de clientes, filtro rápido y opción de asignar rol `tenvika_admin` (solo superadmin).
  - Verify: `npm run build`
  - Files: `src/app/automatizacion-rrss/panel/admin/page.tsx`
- [ ] **E2. UI en `/panel/configuracion` para gestionar colaboradores e invitaciones**
  - Acceptance: Dueño de cuenta (no colaborador) puede ver su equipo, invitar por email (disparando correo de invitación) y revocar acceso.
  - Verify: `npm test` y `npm run build`
  - Files: `src/app/automatizacion-rrss/panel/configuracion/page.tsx`
