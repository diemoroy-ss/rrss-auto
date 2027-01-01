# Spec: Bienvenida Express para Prueba Gratis (`/panel/bienvenida`)

## 1. Objective

Transformar `/automatizacion-rrss/panel/bienvenida` en una experiencia **ultra-express (< 60 segundos)** exclusiva para usuarios de **Prueba Gratis (`plan === 'free'`)**, con mínima fricción y máximo impacto inmediato ("una probadita real" de lo que hace TENVIKA, sin pedir formularios largos ni abrumar con opciones).

### Principios de Diseño (Express)
- **Máximo 1 pantalla compacta** (sin 3 pasos largos ni campos innecesarios):
  - El nombre, negocio y rubro **ya los ingresó** en `/prueba-gratis`, así que no se vuelven a pedir.
  - Solo 1 campo opcional ultra-breve: *"¿Qué vendes o cuál es tu producto estrella? (1 frase)"* + WhatsApp opcional.
- **Acción inmediata en 1 clic según el módulo elegido**:
  - **Marketing**:
    - Botón opcional discreto: *"Conectar Facebook / Instagram (opcional)"* (solo esas 2 redes en prueba gratis).
    - Botón principal grande: **"✨ Crear mis 3 posts gratis ahora"** → en 2 segundos genera 3 publicaciones reales (agendadas si conectó FB/IG, o en borrador si no) respetando el tope del plan `free`, y muestra un preview instantáneo o lleva directo al calendario.
  - **Carta QR**:
    - Botón principal: **"📱 Cargar mi primer producto y ver mi Carta QR"** → lleva directo a `/panel/catalogo` (con foco inmediato en agregar producto o Carga Masiva + acceso directo al QR).
  - **Fideliza**:
    - Botón principal: **"🎁 Ver mi Tarjeta VIP de sellos"** → lleva directo a `/panel/fidelizacion` con configuración lista para probar.
- **Aislamiento**: Esta vista express aplica **solo** a clientes en `plan === 'free'` (los clientes pagos mantienen su flujo normal sin cambios).

---

## 2. Tech Stack & Commands

- **Stack**: Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Firebase Auth + Firestore.
- **Verificación**:
  ```powershell
  npm test
  npm run build
  ```

---

## 3. Project Structure

```text
src/app/automatizacion-rrss/panel/bienvenida/page.tsx   → Rediseño a 1 sola pantalla Express (solo plan === 'free')
src/app/api/onboarding/trial-posts/route.ts             → Mantiene tope estricto del plan free (máx. 3 posts, solo FB/IG)
tasks/spec-trial-express-onboarding.md                  → Este spec
```

---

## 4. Code Style & UX Conventions

- Cero relleno corporativo, cero menciones de "IA" (siempre *"nuestros agentes"*).
- Un solo CTA dominante por pantalla; todo lo secundario es opcional y en 1 clic.
- Si el usuario ya no es `plan === 'free'`, redirigir automáticamente a `/automatizacion-rrss/panel`.

---

## 5. Testing Strategy

- Verificar con `npm run build` sin errores de tipos.
- Prueba manual de 3 recorridos express:
  1. Registro en `/prueba-gratis` eligiendo **solo Marketing** → 1 pantalla → 1 clic crea 3 posts (en borrador si no conectó redes, agendados si conectó FB/IG).
  2. Registro eligiendo **solo Carta QR** → 1 clic directo a `/panel/catalogo` para subir productos y ver el QR.
  3. Registro eligiendo **los 3 módulos** → puede crear los 3 posts en 1 clic y luego saltar directo a Carta QR / Fideliza.

---

## 6. Boundaries

- **Always do**: Respetar estrictamente el cupo del plan `free` (nunca crear más de lo permitido por `PLAN_CONFIGS.free.maxPostsPerMonth`).
- **Ask first**: Cambiar límites del plan `free` o agregar nuevas redes sociales a la prueba gratis (hoy solo Facebook e Instagram).
- **Never do**: Pedir tarjeta de crédito, forzar conexión de redes sociales para avanzar, o mostrar esta pantalla express a clientes con plan pago.

---

## 7. Success Criteria

1. Un usuario nuevo desde `https://tenvika.cl/prueba-gratis` completa la bienvenida express en **menos de 60 segundos** (1 sola pantalla compacta, sin pasos redundantes).
2. Con 1 clic genera sus **3 posts de prueba** (agendados si conectó FB/IG, borradores si no) sin superar el límite `free`.
3. Si eligió **Carta QR**, entra directo a cargar productos y ver su Carta + QR sin pasos de relleno.
4. Usuarios con plan pago que entren a `/panel/bienvenida` son redirigidos al panel normal.
