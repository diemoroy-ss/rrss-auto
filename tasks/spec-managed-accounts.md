# Spec: Gestión Delegada ("Administrado por Tenvika") y Acceso Multi-Usuario a Cuentas

## 1. Objective

Habilitar un sistema completo de **gestión delegada de cuentas** en TENVIKA con dos pilares complementarios:

1. **Administrado por Tenvika (`managedByTenvika`)**:
   - Desde el panel administrativo (`/automatizacion-rrss/panel/admin`), un superadministrador o Administrador de Tenvika puede marcar a un cliente (nivel usuario, abarcando todos sus perfiles/empresas) como **"Administrado por Tenvika"**.
   - Se introduce el nuevo rol **`tenvika_admin`** (Administrador de Tenvika), además de los superusuarios existentes (`santisoftai@gmail.com` y `GENERAL_ADMIN_EMAILS`).
   - Al marcar un cliente como "Administrado por Tenvika", sus cuentas aparecen automáticamente en el selector de cuentas (`NetworkSwitcher`) de los Administradores de Tenvika y Superusuarios, permitiéndoles operar **todo el panel** del cliente (conectar redes sociales OAuth, planificar calendario, crear contenido, gestionar catálogo, estrategias, configuración, etc.) **sin cerrar sesión ni loguearse con las credenciales del cliente**.

2. **Usuarios Delegados / Colaboradores de la Aplicación**:
   - Tanto clientes (dueños de cuenta) como administradores pueden autorizar a otros usuarios por email para acceder y operar una cuenta (usando `collaborators: BusinessCollaborator[]` + `collaboratorEmails: string[]`).
   - Al agregar un colaborador desde la aplicación, **se envía un correo de invitación** (vía `nodemailer`) con enlace directo para crear su cuenta o iniciar sesión.
   - Los colaboradores **no necesitan tener un servicio/plan propio** (hoy 1 usuario = 1 servicio; un colaborador puede existir solo como `role: 'collaborator'` sin negocio propio). Al iniciar sesión, si no tienen servicio propio, el panel los posiciona automáticamente en la(s) cuenta(s) a las que fueron invitados sin exigirles contratar un plan ni completar onboarding de negocio propio.
   - Los colaboradores pueden operar todo el panel de la cuenta asignada (redes, planificación, creación, catálogo, estrategia, configuración) **excepto** gestionar planes/pagos o administrar otros colaboradores.

### User Stories
- **Como Administrador de Tenvika**, quiero marcar un cliente como *"Administrado por Tenvika"* desde el panel admin, para que aparezca en mi selector de cuentas y pueda operarlo directamente.
- **Como Administrador de Tenvika**, quiero ver un banner persistente cuando estoy operando una cuenta ajena (*"Gestionando cuenta de [Cliente] — Modo Tenvika [Volver a mi cuenta]"*), para nunca confundir en qué cuenta estoy publicando o configurando redes.
- **Como Administrador de Tenvika**, cuando conecto una red social (Facebook, Instagram, TikTok, LinkedIn, YouTube, X, Google Business) estando en la cuenta de un cliente, el token y la vinculación deben guardarse en el perfil de ese cliente, no en mi cuenta personal.
- **Como Cliente (dueño de cuenta)**, quiero poder agregar/quitar usuarios de la aplicación como colaboradores de mi cuenta desde mi configuración, para que mi equipo o agencia pueda gestionar mis redes y planificación con su propio login.
- **Como Superusuario (`santisoftai@gmail.com`)**, quiero asignar o revocar el rol `tenvika_admin` a miembros del equipo desde el panel administrativo.

---

## 2. Tech Stack

- **Framework**: Next.js 14.2.3 (App Router) + React 18.2 + TypeScript 5
- **Estilos**: Tailwind CSS 4 + `lucide-react`
- **Auth & Base de Datos**: Firebase Auth + Cloud Firestore (`firebase` 10 cliente, `firebase-admin` 13.7 servidor)
- **Validación**: Zod 4 (`src/lib/schemas.ts`)
- **Testing**: Vitest 4 + Testing Library (`vitest.config.ts`)

---

## 3. Commands

```powershell
# Desarrollo local (puerto 3003)
npm run dev

# Build de producción (verifica TypeScript + App Router)
npm run build

# Lint
npm run lint

# Suite completa de tests unitarios
npm test

# Tests en modo watch (para desarrollo TDD)
npm run test:watch
```

---

## 4. Project Structure

```text
src/
├── lib/
│   ├── saas-modules.ts                → Roles (UserRole, isGeneralAdmin, isTenvikaAdmin), BusinessCollaborator
│   ├── delegated-access.ts            → [NUEVO] Resolución de acceso delegado (server + helpers puros testeables)
│   └── delegated-access.test.ts       → [NUEVO] Tests unitarios de permisos y resolución de effectiveUserId
├── contexts/
│   └── ProfileContext.tsx             → Estado de effectiveUserId, managedAccounts, switchToAccount(), exitManagedAccount()
├── components/
│   ├── NetworkSwitcher.tsx            → Selector de cuentas propias + "Administradas por Tenvika" + "Compartidas conmigo"
│   └── panel/
│       └── ManagedAccountBanner.tsx   → [NUEVO] Banner superior fijo cuando se opera una cuenta de cliente
├── app/
│   ├── automatizacion-rrss/panel/
│   │   ├── layout.tsx                 → Renderiza ManagedAccountBanner globalmente en el panel
│   │   ├── admin/page.tsx             → Toggle "Administrado por Tenvika", selector de rol tenvika_admin, gestión de colaboradores
│   │   ├── configuracion/page.tsx     → Gestión de usuarios/colaboradores por parte del propio cliente
│   │   └── [todos los módulos]        → Usar effectiveUserId desde ProfileContext en lugar de auth.currentUser.uid
│   └── api/
│       ├── admin/users/               → Endpoints para toggle managedByTenvika, asignar rol tenvika_admin
│       ├── account/collaborators/     → [NUEVO] CRUD de colaboradores por el dueño de cuenta o admin
│       ├── account/accessible/        → [NUEVO] Lista las cuentas delegadas accesibles para el usuario autenticado
│       ├── social-auth/               → Propagar targetUserId (validado en servidor) en state OAuth para guardar tokens en el cliente
│       └── [rutas de posts/estrategias/catálogo] → Resolver effectiveUserId vía header X-Target-User-Id validado en backend
firestore.rules                        → Reglas de seguridad para tenvika_admin, managedByTenvika y colaboradores
tasks/
└── spec-managed-accounts.md           → Este documento de especificación
```

---

## 5. Arquitectura y Modelo de Datos

### 5.1 Campos en `users/{uid}` (Firestore)
```typescript
// Nuevos / extendidos en el documento users/{uid}:
role: 'admin' | 'tenvika_admin' | 'owner' | 'collaborator' | 'vendedor' | 'user';
managedByTenvika?: boolean;         // true = gestionado por el equipo Tenvika
managedByTenvikaAt?: string;        // ISO timestamp
managedByTenvikaBy?: string;        // email del admin que activó la marca
collaborators?: BusinessCollaborator[]; // ya existe en saas-modules.ts
collaboratorEmails?: string[];      // array normalizado en minúsculas para consultas array-contains en Firestore
```

### 5.2 Resolución de Contexto (`effectiveUserId`)
- `authUserId`: siempre es `auth.currentUser.uid` (quién está autenticado).
- `effectiveUserId`: por defecto es `authUserId`. Cuando el usuario selecciona una cuenta delegada en `NetworkSwitcher`, `effectiveUserId` cambia al `uid` del cliente seleccionado (persistido en `sessionStorage` para sobrevivir recargas y flujos OAuth, pero limpiado al cerrar sesión).
- **Seguridad en Backend**: Toda ruta API que acepte `X-Target-User-Id` (o `targetUserId` en body/OAuth state) **DEBE** validar mediante `resolveAuthorizedTargetUser(decodedToken, requestedTargetUserId)` que:
  1. `requestedTargetUserId === decodedToken.uid`, O
  2. El caller es `admin` / `tenvika_admin` **y** el cliente destino tiene `managedByTenvika === true` (o el caller es superadmin general), O
  3. El email del caller está listado en `targetUser.collaboratorEmails`.
  - Si no cumple, responde `403 Forbidden`.
- **Seguridad en Firestore Rules**: Actualizar `firestore.rules` para que `isTenvikaAdmin()` y los colaboradores autorizados puedan leer/crear/editar en `users/{userId}`, `social_posts`, `user_strategies`, `user_templates`, `generated_images`, `loyalty_members`, `loyalty_transactions` cuando `userId` corresponde a una cuenta autorizada.
- **Auditoría**: Registrar en `admin_audit_logs` cuando se activa/desactiva `managedByTenvika`, cuando se cambia el rol a `tenvika_admin`, y cuando un admin agrega/remueve colaboradores.

---

## 6. Code Style

Ejemplo de helper puro y tipado siguiendo las convenciones del proyecto (`src/lib/saas-modules.ts`):

```typescript
export function canAccessTargetAccount(params: {
  callerUid: string;
  callerEmail: string;
  callerRole: UserRole;
  targetUid: string;
  targetManagedByTenvika?: boolean;
  targetCollaboratorEmails?: string[];
}): boolean {
  if (params.callerUid === params.targetUid) return true;
  if (isGeneralAdmin(params.callerEmail, params.callerRole)) return true;
  if (params.callerRole === 'tenvika_admin' && params.targetManagedByTenvika) {
    return true;
  }
  const normalizedEmail = params.callerEmail.trim().toLowerCase();
  return Boolean(
    normalizedEmail &&
      params.targetCollaboratorEmails?.includes(normalizedEmail)
  );
}
```

Convenciones:
- TypeScript estricto, sin `any` innecesarios.
- Lógica de negocio y permisos en funciones puras dentro de `src/lib/` con tests `.test.ts` al lado.
- UI en español LATAM, tono directo y claro (sin jerga de IA).

---

## 7. Testing Strategy

- **Unit Tests (Vitest)**:
  - `src/lib/delegated-access.test.ts`: probar toda la matriz de permisos (`owner`, `admin`, `tenvika_admin` con/sin `managedByTenvika`, `collaborator` autorizado/no autorizado, usuario sin permisos).
  - `src/lib/saas-modules.test.ts`: verificar el nuevo rol `tenvika_admin` y que no rompa `isGeneralAdmin`.
- **Verificación de Build**: `npm run build` sin errores de tipos ni de rutas.
- **Verificación Manual (end-to-end)**:
  1. Marcar cliente A como *"Administrado por Tenvika"* en `/panel/admin`.
  2. Cambiar a cliente A desde `NetworkSwitcher` y verificar banner superior.
  3. Crear un post / planificar en calendario / editar configuración / conectar red social y verificar en Firestore que el registro pertenece a `userId = clienteA.uid`.
  4. Salir al propio espacio y verificar que el panel vuelve a los datos propios.
  5. Probar acceso como colaborador invitado por un cliente.

---

## 8. Boundaries

- **Always do**:
  - Validar `X-Target-User-Id` en servidor (nunca confiar solo en el frontend).
  - Ejecutar `npm test` y `npm run build` antes de dar por terminada una fase.
  - Mantener retrocompatibilidad 100% para usuarios que no usan cuentas delegadas (`effectiveUserId === auth.currentUser.uid`).
- **Ask first**:
  - Desplegar cambios en `firestore.rules` a producción (`firebase deploy --only firestore:rules`).
  - Agregar nuevas dependencias npm.
  - Modificar la lista de superusuarios hardcodeada en `GENERAL_ADMIN_EMAILS`.
- **Never do**:
  - Compartir contraseñas o generar tokens de impersonación inseguros en el cliente.
  - Permitir que un `collaborator` o un usuario común se auto-asigne `role: 'admin'`, `role: 'tenvika_admin'` o `managedByTenvika: true`.
  - Borrar tests existentes que fallen para forzar verde.

---

## 9. Success Criteria

1. En `/automatizacion-rrss/panel/admin`, se puede activar/desactivar la marca **"Administrado por Tenvika"** en cualquier cliente y asignar el rol **`tenvika_admin`** a usuarios del equipo.
2. En `NetworkSwitcher`, un `admin` o `tenvika_admin` ve una sección dedicada con los clientes marcados como **"Administrado por Tenvika"** (y sus perfiles) y puede entrar a cualquiera con 1 clic sin re-loguearse.
3. Al estar dentro de una cuenta ajena, se muestra un banner superior persistente con el nombre del cliente y un botón **"Volver a mi cuenta"**.
4. Todas las operaciones del panel (conectar redes OAuth, crear/programar posts, estrategias, catálogo, configuración) leen y escriben sobre `effectiveUserId` (el cliente) y quedan visibles para el cliente si entra a su cuenta.
5. Desde configuración de cuenta, un cliente puede agregar o revocar colaboradores por email, y esos colaboradores ven la cuenta en su `NetworkSwitcher`.
6. Intentar acceder vía API a un `X-Target-User-Id` sin autorización devuelve `403 Forbidden`.
7. `npm test` y `npm run build` pasan en verde.

---

## 10. Resolved Decisions

1. **Colaboradores sin servicio propio + Invitación por correo**: Los colaboradores agregados por un cliente no necesitan tener un servicio/plan propio. Al invitarlos desde la app, se envía un correo de invitación (vía `nodemailer`) y, al registrarse/iniciar sesión con ese email, acceden directamente a la(s) cuenta(s) delegadas sin pasar por onboarding ni compra de plan.
2. **Permisos del colaborador**: Pueden operar todo el panel de la cuenta asignada excepto facturación/planes y gestión de otros colaboradores.
