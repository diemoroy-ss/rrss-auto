# Plan Técnico: Gestión Delegada ("Administrado por Tenvika") y Colaboradores

Referencia: [spec-managed-accounts.md](file:///c:/Users/diemo/Desktop/Apps/santisoft-automatizacion/tasks/spec-managed-accounts.md)

## 1. Arquitectura y Dependencias

```text
[Fase A: Dominio y Seguridad]
  src/lib/saas-modules.ts (rol tenvika_admin)
  src/lib/delegated-access.ts + tests (matriz de permisos + helper server)
  firestore.rules (reglas para tenvika_admin, managedByTenvika y colaboradores)
        │
        ▼
[Fase B: APIs de Administración y Colaboradores]
  /api/admin/users/* (toggle managedByTenvika, asignar rol tenvika_admin, listado)
  /api/account/accessible (cuentas delegadas visibles para el usuario logueado)
  /api/account/collaborators (CRUD + envío de email de invitación con nodemailer)
        │
        ▼
[Fase C: Contexto Global y UX de Cambio de Cuenta]
  ProfileContext.tsx (effectiveUserId, managedAccounts, switchToAccount, auto-landing para colaboradores sin servicio propio)
  NetworkSwitcher.tsx (secciones: Mis Cuentas / Administradas por Tenvika / Compartidas conmigo)
  ManagedAccountBanner.tsx + panel/layout.tsx (banner fijo "Modo Tenvika" / "Cuenta compartida")
        │
        ▼
[Fase D: Propagación de effectiveUserId en Panel, APIs y OAuth]
  Fetch helper / header X-Target-User-Id en llamadas API
  Rutas /api/social-auth/* (propagar targetUserId en state OAuth)
  Páginas del panel (configuración, crear, calendario, catálogo, estrategia, etc.)
        │
        ▼
[Fase E: UI de Administración y Configuración de Colaboradores]
  panel/admin/page.tsx (toggle "Administrado por Tenvika" + rol tenvika_admin)
  panel/configuracion/page.tsx (sección "Equipo / Colaboradores" con invitación por correo)
```

## 2. Orden de Implementación

1. **Fase A (Base pura y testeada)**: Actualizar `UserRole` en `saas-modules.ts`, crear `src/lib/delegated-access.ts` con tests unitarios en Vitest, y preparar `firestore.rules`.
2. **Fase B (Backend APIs)**: Endpoints de admin (`managedByTenvika` y rol `tenvika_admin`), endpoint `/api/account/accessible`, y `/api/account/collaborators` con envío de correo de invitación.
3. **Fase C (Contexto y Selector)**: Extender `ProfileContext` para manejar `effectiveUserId` y `managedAccounts` (incluyendo auto-selección para colaboradores sin servicio propio), actualizar `NetworkSwitcher` y agregar `ManagedAccountBanner` en `panel/layout.tsx`.
4. **Fase D (Propagación en Panel y OAuth)**: Asegurar que las páginas del panel y las rutas `/api/social-auth/*` + `/api/posts/*` + `/api/strategies/*` + `/api/catalogo/*` operen sobre `effectiveUserId` validado en servidor.
5. **Fase E (UI Admin & Cliente)**: Toggle "Administrado por Tenvika" y selector de rol en `panel/admin/page.tsx`; pestaña/sección de colaboradores con envío de invitación en `panel/configuracion/page.tsx`.

## 3. Riesgos y Mitigaciones

- **Riesgo 1: Publicar o conectar redes en la cuenta equivocada.**
  - *Mitigación*: `ManagedAccountBanner` fijo en la parte superior del panel con color distintivo y botón "Volver a mi cuenta". Además, `sessionStorage` limpia el contexto al cerrar sesión.
- **Riesgo 2: Llamadas cliente directas a Firestore usando `auth.currentUser.uid`.**
  - *Mitigación*: Auditar y reemplazar `auth.currentUser.uid` por `effectiveUserId` (expuesto por `useProfile()`) en las páginas del panel, y actualizar `firestore.rules` para autorizar lecturas/escrituras de `tenvika_admin` y colaboradores.
- **Riesgo 3: Colaboradores sin plan propio bloqueados por `ModuleGuard` o `UpsellGate`.**
  - *Mitigación*: Cuando un usuario tiene `effectiveUserId !== authUserId`, `ProfileContext` carga `planConfig`, `contractedModules` y `subscriptionExpiry` **del cliente dueño de la cuenta**, no del colaborador.
- **Riesgo 4: Despliegue de `firestore.rules`.**
  - *Mitigación*: Dejar `firestore.rules` listo en el repo y pedir confirmación explícita antes de ejecutar `firebase deploy --only firestore:rules`.

## 4. Checkpoints de Verificación

- Tras **Fase A**: `npm test` pasa en verde con cobertura completa de la matriz de permisos.
- Tras **Fase B y C**: `npm run build` pasa sin errores de TypeScript; el selector muestra cuentas delegadas.
- Tras **Fase D y E**: `npm test` y `npm run build` en verde + prueba manual de flujo completo (marcar cliente → entrar sin loguearse → crear/planificar/conectar red → salir).
