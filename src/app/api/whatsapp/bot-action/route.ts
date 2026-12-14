import { NextResponse } from 'next/server';
import { adminDb } from '../../../../lib/firebase-admin';
import { generateNicheRadarAnalysis } from '../../../../lib/niche-radar';
import { getQuotaUsageAdmin, getPlanLimitAdmin, getAiPlanLimitAdmin, checkUserTrialStatus } from '../../../../lib/quota-admin';
import { enqueuePostTask } from '../../../../lib/gcp-tasks';
import { getFreeModel, generateFreeText } from '../../../../lib/gemini-free';
import { getNextScheduleSlotServer } from '../../../../lib/schedule-continuity-server';
import { resolveContractedModules, isGeneralAdmin } from '../../../../lib/saas-modules';
import { computeShortMerchantCode } from '../../../../lib/fideliza-helpers';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

export const dynamic = 'force-dynamic';

interface AccountOption {
  userId: string;
  profileId: string;
  businessName: string;
  rubro: string;
  email: string;
  userPlan: string;
  userDoc: any;
  profileDoc: any;
}

const NETWORK_META: Record<string, { name: string; emoji: string }> = {
  instagram: { name: 'Instagram', emoji: '📸' },
  facebook: { name: 'Facebook', emoji: '🔵' },
  linkedin: { name: 'LinkedIn', emoji: '💼' },
  tiktok: { name: 'TikTok', emoji: '🎵' },
  youtube: { name: 'YouTube', emoji: '▶️' },
  x: { name: '𝕏', emoji: '𝕏' },
};

function formatNetworks(networks: string[]): string {
  if (!networks || networks.length === 0) return 'Ninguna red';
  return networks
    .map((net) => {
      const meta = NETWORK_META[net.toLowerCase()];
      return meta ? `${meta.emoji} ${meta.name}` : net;
    })
    .join(', ');
}

function formatNetworksBulletList(networks: string[]): string {
  if (!networks || networks.length === 0) return '• _(Ninguna red asociada)_';
  return networks
    .map((net) => {
      const meta = NETWORK_META[net.toLowerCase()];
      return `• ${meta ? `${meta.emoji} ${meta.name}` : net}`;
    })
    .join('\n');
}

/**
 * Para posts de feed estándar: Instagram y Facebook son las redes predeterminadas.
 * Si el negocio tiene LinkedIn y no Meta, se usa LinkedIn.
 * Las demás (TikTok, YouTube, X) solo se activan si el usuario las agrega expresamente (+tiktok, +x, etc.).
 */
function getConnectedNetworksForAccount(profileDoc: any, userDoc: any): string[] {
  const p = profileDoc || {};
  const u = userDoc || {};
  const isDefault = !p.id || p.id === 'default';
  const connected: string[] = [];

  if (p.instagramToken_enc || (isDefault && u.instagramToken_enc)) connected.push('instagram');
  if (p.facebookToken_enc || (isDefault && u.facebookToken_enc)) connected.push('facebook');
  if (p.tiktokToken_enc || (isDefault && u.tiktokToken_enc)) connected.push('tiktok');
  if (p.accounts?.youtube?.connected || p.youtubeConnected || (isDefault && u.youtubeConnected)) connected.push('youtube');
  if (p.accounts?.x?.connected || p.xConnected || (isDefault && u.xConnected)) connected.push('x');

  return connected;
}

function buildAddNetworkHint(profileDoc: any, userDoc: any, currentNetworks: string[] = []): string {
  const connected = getConnectedNetworksForAccount(profileDoc, userDoc);
  const currentSet = new Set(currentNetworks.map((n) => n.toLowerCase()));
  const availableToAdd = connected.filter((n) => !currentSet.has(n));
  if (availableToAdd.length === 0) return '';
  const suggestions = availableToAdd.map((n) => `*+${n}*`).join(', ');
  return `• Agregar otra red conectada: escribe ${suggestions}\n`;
}

function getDefaultPostNetworks(profileDoc: any, userDoc: any): string[] {
  const p = profileDoc || {};
  const u = userDoc || {};
  const isDefault = !p.id || p.id === 'default';

  const networks: string[] = [];

  const fbOK = !!p.facebookToken_enc || (isDefault && !!u.facebookToken_enc);
  const igOK = !!p.instagramToken_enc || (isDefault && !!u.instagramToken_enc);
  const liOK = !!p.linkedinUserToken_enc || !!p.linkedinToken_enc || (isDefault && (!!u.linkedinUserToken_enc || !!u.linkedinToken_enc)) || !!p.accounts?.linkedin;

  if (igOK) networks.push('instagram');
  if (fbOK) networks.push('facebook');
  if (networks.length === 0 && liOK) networks.push('linkedin');

  return networks.length > 0 ? networks : ['instagram', 'facebook'];
}

function extractNetworksFromPhrase(phrase: string): string[] {
  const t = phrase.toLowerCase().replace(/[\+\-]/g, ' ');
  const detected: string[] = [];

  if (/\b(instagram|ig|insta)\b/.test(t)) detected.push('instagram');
  if (/\b(facebook|fb|face)\b/.test(t)) detected.push('facebook');
  if (/\b(linkedin|li|linkdin)\b/.test(t)) detected.push('linkedin');
  if (/\b(tiktok|tt|tik\s*tok)\b/.test(t)) detected.push('tiktok');
  if (/\b(youtube|yt|you\s*tube)\b/.test(t)) detected.push('youtube');
  if (/\b(x|twitter)\b/.test(t)) detected.push('x');

  return Array.from(new Set(detected));
}

function isSafePhoneMatch(p1: string, p2: string): boolean {
  if (!p1 || !p2) return false;
  const s1 = p1.replace(/\D/g, '');
  const s2 = p2.replace(/\D/g, '');
  if (!s1 || !s2) return false;
  if (s1 === s2) return true;
  // Solo permitir sufijo si ambos tienen al menos 8 dígitos (ej: 9XXXXXXXX vs 569XXXXXXXX)
  if (s1.length >= 8 && s2.length >= 8) {
    return s1.slice(-8) === s2.slice(-8);
  }
  return false;
}

// Cache en memoria para reducir lecturas masivas de Firestore en WhatsApp
let cachedUsersSnapshot: { docs: any[]; expiresAt: number } | null = null;

async function getCachedUsersDocs(db: any) {
  const now = Date.now();
  if (cachedUsersSnapshot && now < cachedUsersSnapshot.expiresAt) {
    return cachedUsersSnapshot.docs;
  }
  const snap = await db.collection('users').get();
  cachedUsersSnapshot = {
    docs: snap.docs,
    expiresAt: now + 2 * 60 * 1000 // TTL de 2 minutos
  };
  return cachedUsersSnapshot.docs;
}

/**
 * Endpoint central para procesar acciones de WhatsApp provenientes de n8n / Evolution API.
 * Identifica si el teléfono pertenece a una o múltiples cuentas/perfiles.
 * Si tiene más de una cuenta, permite alternar y siempre recuerda el comando para cambiar.
 */
export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || req.headers.get('x-api-key') || '';
    const botSecret = process.env.WHATSAPP_BOT_SECRET || process.env.EVOLUTION_API_KEY;

    const body = await req.json();
    const { phone, remoteJid, action = '0', text = '', pushName = 'Cliente', secret } = body;

    // Validación de seguridad si hay un secreto configurado
    if (botSecret) {
      const token = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (token !== botSecret && secret !== botSecret) {
        return NextResponse.json({ error: 'No autorizado para ejecutar acciones de WhatsApp' }, { status: 401 });
      }
    }

    if (!phone) {
      return NextResponse.json({ error: 'Falta el número de teléfono' }, { status: 400 });
    }

    if (!adminDb) {
      return NextResponse.json({ error: 'Base de datos no inicializada' }, { status: 500 });
    }

    const cleanPhone = phone.replace(/\D/g, '');
    const cleanInput = (text || '').trim().toLowerCase();

    // 1. Buscar TODAS las marcas/perfiles que tengan este teléfono en "Datos & Contacto" (p.phone)
    const matchedAccounts: AccountOption[] = [];
    const userDocs = await getCachedUsersDocs(adminDb);

    // Primer barrido: buscar coincidencias directas en los Datos de Contacto de la Marca (profile.phone)
    for (const doc of userDocs) {
      const uData = doc.data();
      const profiles = Array.isArray(uData.profiles) ? uData.profiles : [];

      profiles.forEach((p: any) => {
        const pPhone = p.phone || p.whatsappPhone || '';
        const isProfilePhoneMatch = isSafePhoneMatch(pPhone, cleanPhone);

        if (isProfilePhoneMatch) {
          matchedAccounts.push({
            userId: doc.id,
            profileId: p.id || 'default',
            businessName: p.name || uData.displayName || 'Mi Negocio',
            rubro: p.rubro || uData.rubro || 'General',
            email: uData.email || '',
            userPlan: uData.plan || 'free',
            userDoc: uData,
            profileDoc: p,
          });
        }
      });
    }

    // Segundo barrido (Fallback): si ninguna marca tiene el teléfono en Datos & Contacto, buscar en el usuario
    if (matchedAccounts.length === 0) {
      for (const doc of userDocs) {
        const uData = doc.data();
        const userPhone = uData.phone || uData.whatsappPhone || '';
        const isUserPhoneMatch = isSafePhoneMatch(userPhone, cleanPhone);

        if (isUserPhoneMatch) {
          const profiles = Array.isArray(uData.profiles) ? uData.profiles : [];
          if (profiles.length > 0) {
            profiles.forEach((p: any) => {
              matchedAccounts.push({
                userId: doc.id,
                profileId: p.id || 'default',
                businessName: p.name || uData.displayName || 'Mi Negocio',
                rubro: p.rubro || uData.rubro || 'General',
                email: uData.email || '',
                userPlan: uData.plan || 'free',
                userDoc: uData,
                profileDoc: p,
              });
            });
          } else {
            matchedAccounts.push({
              userId: doc.id,
              profileId: 'default',
              businessName: uData.displayName || 'Mi Negocio',
              rubro: uData.rubro || 'General',
              email: uData.email || '',
              userPlan: uData.plan || 'free',
              userDoc: uData,
              profileDoc: null,
            });
          }
        }
      }
    }

    // Si el usuario no tiene ninguna cuenta asociada en la plataforma
    if (matchedAccounts.length === 0) {
      const isPlanOrDemoInquiry =
        /propuesta|demo|muestra|quiero activar|activar (este |un )?plan|informaci[oó]n (de |sobre )?(los )?planes|precios?|tarifas?|planes disponibles|cu[aá]les son los planes/i.test(cleanInput) ||
        /plan\s+(starter|growth|pro|business|free|prueba)/i.test(cleanInput) ||
        /hola santisoft.*propuesta/i.test(cleanInput);

      if (isPlanOrDemoInquiry) {
        let specificPlanResponse = "";
        if (/starter/i.test(cleanInput)) {
          specificPlanResponse =
            `⚡ *Plan Starter ($24.990 CLP/mes)*:\n` +
            `• 20 publicaciones al mes en tus redes (Instagram y Facebook)\n` +
            `• 2 videos verticales para Reels y TikTok al mes\n` +
            `• 20 diseños fotográficos preparados por nuestros agentes\n` +
            `• Programación y publicación 100% automática\n\n` +
            `¿Te gustaría activar este plan para tu marca? Responde *"SÍ"* o indícanos el nombre de tu negocio para enviarte el enlace de activación directa.`;
        } else if (/growth/i.test(cleanInput)) {
          specificPlanResponse =
            `🚀 *Plan Growth ($44.990 CLP/mes)* ⭐ _El más recomendado_:\n` +
            `• 40 publicaciones al mes en todas tus redes\n` +
            `• 6 videos con guión y locución para Reels y TikTok\n` +
            `• 40 imágenes de alta calidad creadas por nuestros agentes\n` +
            `• Bot de WhatsApp para revisar y aprobar publicaciones desde este chat\n` +
            `• 2 artículos de Blog SEO al mes\n\n` +
            `¿Te gustaría activar el Plan Growth? Responde *"SÍ"* o indícanos el nombre de tu marca para guiarte en el alta de tu cuenta.`;
        } else if (/pro/i.test(cleanInput)) {
          specificPlanResponse =
            `👑 *Plan Pro ($89.990 CLP/mes)*:\n` +
            `• 80 publicaciones al mes\n` +
            `• 12 videos con locución y edición completa\n` +
            `• 80 imágenes de alto impacto\n` +
            `• Bot de WhatsApp completo + Meta Ads integrado y Radar de Nicho\n` +
            `• 8 artículos de Blog SEO al mes\n\n` +
            `¿Deseas activar el Plan Pro? Responde *"SÍ"* o indícanos el nombre de tu marca para coordinar la activación.`;
        } else if (/free|prueba/i.test(cleanInput)) {
          specificPlanResponse =
            `🎁 *Prueba Gratuita por 10 Días ($0)*:\n` +
            `• 5 publicaciones automáticas preparadas por nuestros agentes\n` +
            `• 8 imágenes personalizadas para tu marca\n` +
            `• Publicación en tus redes (Instagram, Facebook)\n` +
            `• 100% sin costo y sin tarjeta de crédito\n\n` +
            `Para comenzar la prueba gratis de inmediato, indícanos el nombre de tu negocio o regístrate en https://socialpilot.cl/registro en menos de 1 minuto.`;
        } else {
          specificPlanResponse =
            `🚀 *Planes SocialPilot by Santisoft:*\n\n` +
            `🎁 *1. Prueba Gratuita ($0)*\n` +
            `• 5 publicaciones automáticas por 10 días\n` +
            `• Sin tarjeta ni compromisos\n\n` +
            `⚡ *2. Plan Starter ($24.990 CLP/mes)*\n` +
            `• 20 publicaciones en redes al mes\n` +
            `• 2 videos verticales para Reels y TikTok\n` +
            `• Todas tus redes conectadas\n\n` +
            `🚀 *3. Plan Growth ($44.990 CLP/mes)* ⭐ _El más popular_\n` +
            `• 40 publicaciones al mes\n` +
            `• 6 videos con locución y guión\n` +
            `• Bot de WhatsApp para revisar y aprobar posts\n\n` +
            `👑 *4. Plan Pro ($89.990 CLP/mes)*\n` +
            `• 80 publicaciones al mes\n` +
            `• 12 videos con locución\n` +
            `• Meta Ads integrado + Radar de Nicho semanal\n\n` +
            `¿Cuál de estos planes te interesa para tu negocio? Responde con el nombre del plan (ej: *Starter*, *Growth*, *Pro* o *Prueba*) y te ayudamos a comenzar de inmediato.`;
        }

        const replyText =
          `¡Hola ${pushName}! 👋 Qué gusto saludarte.\n\n` +
          `Vimos tu mensaje sobre la propuesta que prepararon nuestros agentes.\n\n` +
          specificPlanResponse;

        return NextResponse.json({
          success: true,
          replyText,
          isRegistered: false,
        });
      }

      const notFoundMessage =
        `¡Hola ${pushName}! 👋\n\n` +
        `No encontramos una cuenta de SocialPilot asociada a este número de teléfono (*${phone}*).\n\n` +
        `Para vincular tu cuenta:\n` +
        `1. Ingresa a tu panel en https://socialpilot.cl\n` +
        `2. Ve a *Configuración > Datos & Contacto*\n` +
        `3. Añade este número en tu teléfono de contacto y guarda los cambios.\n\n` +
        `🛡️ _Recuerda guardar este número (+56 9 6590 9543) en tu agenda como *SocialPilot Agentes* para que WhatsApp reconozca la cuenta como segura._\n\n` +
        `Una vez guardado, vuelve a escribirme para activar tu asistente. 🚀`;

      return NextResponse.json({
        success: true,
        replyText: notFoundMessage,
        isRegistered: false,
      });
    }

    const hasMultipleAccounts = matchedAccounts.length > 1;

    // 2. Obtener sesión activa de WhatsApp (para recordar qué cuenta está seleccionada)
    const chatDocRef = adminDb.collection('whatsapp_chats').doc(cleanPhone);
    const chatDocSnap = await chatDocRef.get();
    const chatData = chatDocSnap.exists ? chatDocSnap.data() : {};
    let activeIndex = chatData?.activeAccountIndex ?? 0;

    // Si el índice guardado ya no es válido, reiniciar al primero
    if (activeIndex >= matchedAccounts.length || activeIndex < 0) {
      activeIndex = 0;
    }

    // ----------------------------------------------------
    // MANEJO DE CAMBIO DE CUENTA EXPLÍCITO
    // ----------------------------------------------------
    const wantsToChangeAccount =
      action === '8' ||
      cleanInput === '8' ||
      cleanInput.includes('cambiar cuenta') ||
      cleanInput.includes('otra cuenta') ||
      cleanInput.includes('cambiar negocio') ||
      cleanInput === 'cuentas' ||
      cleanInput === 'cambiar';

    if (wantsToChangeAccount && hasMultipleAccounts) {
      let accountsList = '';
      matchedAccounts.forEach((acc, idx) => {
        const isCurrent = idx === activeIndex ? ' *(Actual)*' : '';
        accountsList += `*${idx + 1}.* ${acc.businessName} (${acc.rubro}) - _${acc.email}_${isCurrent}\n`;
      });

      const replyText =
        `🏢 *Cuentas disponibles asociadas a tu teléfono:*\n\n` +
        accountsList +
        `\n👉 Responde con *C1*, *C2*, *C3*... para seleccionar la cuenta que deseas gestionar.\n` +
        `_Ejemplo: Escribe *C1* para elegir la primera opción._`;

      return NextResponse.json({
        success: true,
        replyText,
        hasMultipleAccounts,
      });
    }

    // Si el usuario respondió "C1", "C2", etc., para seleccionar cuenta
    const matchAccountSelection = cleanInput.match(/^c([1-9]\d*)$/);
    if (matchAccountSelection && hasMultipleAccounts) {
      const selectedIndex = parseInt(matchAccountSelection[1], 10) - 1;
      if (selectedIndex >= 0 && selectedIndex < matchedAccounts.length) {
        activeIndex = selectedIndex;
        await chatDocRef.set({ activeAccountIndex: activeIndex }, { merge: true });

        const selectedAcc = matchedAccounts[activeIndex];
        const replyText =
          `✅ *Cuenta activa cambiada con éxito.*\n\n` +
          `Ahora estás gestionando: *${selectedAcc.businessName}* (${selectedAcc.rubro})\n\n` +
          `¿Qué deseas hacer ahora?\n` +
          `1️⃣ Ver próximos posts\n` +
          `2️⃣ Ver posts publicados\n` +
          `3️⃣ Radar de nicho\n` +
          `4️⃣ Crear post puntual (AHORA o en cola)\n` +
          `5️⃣ Planificar estrategia (2 semanas) 🗓️\n` +
          `6️⃣ Aprobar pendientes\n` +
          `7️⃣ Ver cuota y estadísticas\n\n` +
          `_💡 Recuerda: Puedes escribir *8* o *CAMBIAR* en cualquier momento para volver a otra cuenta._`;

        return NextResponse.json({
          success: true,
          replyText,
          hasMultipleAccounts,
          activeAccount: selectedAcc.businessName,
        });
      }
    }

    // Cuenta activa para procesar la acción
    const currentAccount = matchedAccounts[activeIndex];
    const { userId, profileId, businessName, rubro, userPlan, email, userDoc, profileDoc } = currentAccount;

    // Asegurar que activeAccountIndex esté guardado en sesión
    if (chatData?.activeAccountIndex !== activeIndex) {
      await chatDocRef.set({ activeAccountIndex: activeIndex }, { merge: true });
    }

    // Nota que se agrega al final si tiene varias cuentas conectadas
    const multiAccountFooter = hasMultipleAccounts
      ? `\n\n━━━━━━━━━━━━━━━\n🔄 _Gestionando: *${businessName}*. Tienes ${matchedAccounts.length} cuentas vinculadas. Escribe *8* o *CAMBIAR* para alternar._`
      : '';

    let replyText = '';

    // Resolver servicios contratados/activos para menú jerárquico
    const activeModules = resolveContractedModules(
      userDoc,
      profileDoc,
      isGeneralAdmin(userDoc?.email, userDoc?.role)
    );
    const enabledServices: Array<'marketing' | 'qr' | 'fideliza'> = [];
    if (activeModules.marketing) enabledServices.push('marketing');
    if (activeModules.qr || profileDoc?.menuDigitalEnabled) enabledServices.push('qr');
    if (activeModules.fideliza || profileDoc?.fidelizacionEnabled || profileDoc?.fidelizacionConfig?.enabled) {
      enabledServices.push('fideliza');
    }
    if (enabledServices.length === 0) enabledServices.push('marketing');

    // Detección inteligente de acción si viene como texto libre o desde selector de cuentas / servicios
    let effectiveAction = action;
    const isMenuGreeting = /^(0|hola|hi|buenas|menu|men[uú]|inicio|volver)$/i.test(cleanInput);

    if (isMenuGreeting) {
      effectiveAction = '0';
    } else if (chatData?.menuStage === 'accounts' && hasMultipleAccounts && /^[1-9]\d*$/.test(cleanInput)) {
      const pickedIdx = parseInt(cleanInput, 10) - 1;
      if (pickedIdx >= 0 && pickedIdx < matchedAccounts.length) {
        const pickedAcc = matchedAccounts[pickedIdx];
        const pickedModules = resolveContractedModules(
          pickedAcc.userDoc,
          pickedAcc.profileDoc,
          isGeneralAdmin(pickedAcc.userDoc?.email, pickedAcc.userDoc?.role)
        );
        const pickedServices: Array<'marketing' | 'qr' | 'fideliza'> = [];
        if (pickedModules.marketing) pickedServices.push('marketing');
        if (pickedModules.qr || pickedAcc.profileDoc?.menuDigitalEnabled) pickedServices.push('qr');
        if (pickedModules.fideliza || pickedAcc.profileDoc?.fidelizacionEnabled || pickedAcc.profileDoc?.fidelizacionConfig?.enabled) {
          pickedServices.push('fideliza');
        }
        if (pickedServices.length === 0) pickedServices.push('marketing');

        if (pickedServices.length === 1) {
          await chatDocRef.set({ activeAccountIndex: pickedIdx, menuStage: pickedServices[0] }, { merge: true });
          const onlySvc = pickedServices[0];
          const switchOpt = `\n8️⃣ *Cambiar de cuenta / negocio*`;
          let directReply = '';
          if (onlySvc === 'qr') {
            const menuUrl = `https://menu.socialpilot.cl/${pickedAcc.userId}___${pickedAcc.profileId}`;
            directReply =
              `✅ Cuenta seleccionada: *${pickedAcc.businessName}*\n\n` +
              `🍽️ *SocialPilot Carta Digital QR*\n` +
              `🔗 Enlace público:\n${menuUrl}\n` +
              `${switchOpt}`;
          } else if (onlySvc === 'fideliza') {
            const shortCode = pickedAcc.profileDoc?.fidelizacionConfig?.merchantCode || computeShortMerchantCode(pickedAcc.userId, pickedAcc.profileId);
            directReply =
              `✅ Cuenta seleccionada: *${pickedAcc.businessName}*\n\n` +
              `🎁 *SocialPilot Fideliza*\n` +
              `🏷️ Código: *${shortCode}*\n` +
              `🔗 Club:\nhttps://fideliza.socialpilot.cl/${shortCode}\n` +
              `🖥️ Caja:\nhttps://fideliza.socialpilot.cl/caja\n` +
              `${switchOpt}`;
          } else {
            directReply =
              `✅ Cuenta seleccionada: *${pickedAcc.businessName}* (${pickedAcc.rubro})\n\n` +
              `¿Qué necesitas gestionar en tus redes hoy?\n\n` +
              `1️⃣ *Próximos posts agendados*\n` +
              `2️⃣ *Posts ya publicados (historial)*\n` +
              `3️⃣ *Radar de nicho y tendencias*\n` +
              `4️⃣ *Crear post puntual (AHORA o en cola)*\n` +
              `5️⃣ *Planificar estrategia (2 semanas) 🗓️*\n` +
              `6️⃣ *Aprobar posts pendientes*\n` +
              `7️⃣ *Ver cuota y estadísticas*\n` +
              `8️⃣ *Cambiar de cuenta / negocio*\n\n` +
              `_Escribe el número de la opción que prefieras._`;
          }
          return NextResponse.json({
            success: true,
            replyText: directReply,
            businessName: pickedAcc.businessName,
            userPlan: pickedAcc.userPlan,
            actionExecuted: 'select_account',
            hasMultipleAccounts,
          });
        }

        await chatDocRef.set(
          { activeAccountIndex: pickedIdx, menuStage: 'services', serviceChoices: pickedServices },
          { merge: true }
        );
        const numberEmojis = ['1️⃣', '2️⃣', '3️⃣'];
        const serviceLabels: Record<'marketing' | 'qr' | 'fideliza', string> = {
          marketing: '*SocialPilot* (Redes Sociales y Contenido)',
          qr: '*Carta Digital QR* (Menú interactivo)',
          fideliza: '*Club Fideliza* (Puntos, sellos y caja)',
        };
        const servicesLines = pickedServices
          .map((svc, idx) => `${numberEmojis[idx] || `${idx + 1}.`} ${serviceLabels[svc]}`)
          .join('\n');

        return NextResponse.json({
          success: true,
          replyText:
            `✅ Cuenta seleccionada: *${pickedAcc.businessName}* (${pickedAcc.rubro})\n\n` +
            `¿Qué servicio quieres gestionar hoy? Responde con un número:\n\n` +
            `${servicesLines}\n` +
            `8️⃣ *Cambiar de cuenta / negocio*\n\n` +
            `_Escribe el número del servicio que deseas abrir._`,
          businessName: pickedAcc.businessName,
          userPlan: pickedAcc.userPlan,
          actionExecuted: 'select_account',
          hasMultipleAccounts,
        });
      }
    } else if (chatData?.menuStage === 'services' && /^[1-3]$/.test(cleanInput)) {
      const choices: string[] = Array.isArray(chatData?.serviceChoices) && chatData.serviceChoices.length > 0
        ? chatData.serviceChoices
        : enabledServices;
      const chosenService = choices[parseInt(cleanInput, 10) - 1];
      if (chosenService === 'marketing') {
        effectiveAction = 'menu_marketing';
        await chatDocRef.set({ menuStage: 'marketing' }, { merge: true });
      } else if (chosenService === 'qr') {
        effectiveAction = '9';
      } else if (chosenService === 'fideliza') {
        effectiveAction = '10';
      }
    } else if (/^(social\s*pilot|marketing)$/i.test(cleanInput) && enabledServices.includes('marketing')) {
      effectiveAction = 'menu_marketing';
      await chatDocRef.set({ menuStage: 'marketing' }, { merge: true });
    } else if (/^(carta\s*(qr|digital)?|men[uú]\s*qr)$/i.test(cleanInput) && enabledServices.includes('qr')) {
      effectiveAction = '9';
    } else if (/^(fideliza|club\s*fideliza|club\s*vip)$/i.test(cleanInput) && enabledServices.includes('fideliza')) {
      effectiveAction = '10';
    }

    if (effectiveAction === '0' || !effectiveAction) {
      if (
        !isMenuGreeting &&
        (/propuesta|demo|muestra|quiero activar|activar (este |un )?plan|informaci[oó]n (de |sobre )?(los )?planes|precios?|tarifas?|planes disponibles|cu[aá]les son los planes/i.test(cleanInput) ||
        /plan\s+(starter|growth|pro|business|free|prueba)/i.test(cleanInput) ||
        /hola santisoft.*propuesta/i.test(cleanInput))
      ) {
        effectiveAction = 'planes_info';
      } else if (!isMenuGreeting && /^6\b|aprobar|publicar ya|publicar ahora|ahora|cola/i.test(cleanInput)) {
        effectiveAction = '6';
      } else if (
        !isMenuGreeting &&
        (/^(\+|\-|solo\s+|sin\s+|quitar\s+|sacar\s+|desasociar\s+|desvincular\s+|agregar\s+|sumar\s+|asociar\s+|incluir\s+|redes\b|cambiar\s+redes)/i.test(cleanInput) ||
        /^(solo\s+(instagram|ig|facebook|fb|linkedin|tiktok|youtube|x))/i.test(cleanInput) ||
        cleanInput === 'redes')
      ) {
        effectiveAction = 'redes';
      } else if (!isMenuGreeting && /^5\b|estrategia|semanas?|planificar|planificacion|calendario/i.test(cleanInput)) {
        effectiveAction = '5';
      } else if (!isMenuGreeting && /^4\b|crear post|nueva idea|crear/i.test(cleanInput)) {
        effectiveAction = '4';
      } else if (!isMenuGreeting && /^1\b|proximos|agendados/i.test(cleanInput)) {
        effectiveAction = '1';
      } else if (!isMenuGreeting && /^2\b|publicados|historial/i.test(cleanInput)) {
        effectiveAction = '2';
      } else if (!isMenuGreeting && /^3\b|radar|tendencias/i.test(cleanInput)) {
        effectiveAction = '3';
      } else if (!isMenuGreeting && /^7\b|cuota|plan|estadisticas/i.test(cleanInput)) {
        effectiveAction = '7';
      } else if (!isMenuGreeting && /^8\b|cambiar cuenta|otra cuenta|cambiar negocio|cuentas|cambiar/i.test(cleanInput)) {
        effectiveAction = '8';
      }
    }

    // 3. Ejecutar la acción
    switch (effectiveAction) {
      // ----------------------------------------------------
      // OPCIÓN 1: Ver próximos posts agendados
      // ----------------------------------------------------
      case '1': {
        const [confirmedSnap, pendingSnap] = await Promise.all([
          adminDb
            .collection('social_posts')
            .where('userId', '==', userId)
            .where('status', '==', 'confirmed')
            .get(),
          adminDb
            .collection('social_posts')
            .where('userId', '==', userId)
            .where('status', '==', 'pending')
            .get(),
        ]);

        const allDocs = [...confirmedSnap.docs, ...pendingSnap.docs];
        const nowThreshold = Date.now() - 3 * 60 * 60 * 1000; // Considera posts de hoy y futuros

        const upcomingPosts = allDocs
          .map((d) => ({ id: d.id, ...d.data() } as any))
          .filter((p) => {
            const matchesProfile = !p.profileId || p.profileId === profileId;
            const schedTime = p.scheduledFor?.toDate ? p.scheduledFor.toDate().getTime() : new Date(p.scheduledFor || 0).getTime();
            return matchesProfile && schedTime >= nowThreshold;
          })
          .sort((a, b) => {
            const timeA = a.scheduledFor?.toDate ? a.scheduledFor.toDate().getTime() : new Date(a.scheduledFor || 0).getTime();
            const timeB = b.scheduledFor?.toDate ? b.scheduledFor.toDate().getTime() : new Date(b.scheduledFor || 0).getTime();
            return timeA - timeB;
          })
          .slice(0, 5);

        if (upcomingPosts.length === 0) {
          replyText =
            `📅 *Próximos Posts de ${businessName}:*\n\n` +
            `No tienes publicaciones agendadas actualmente.\n\n` +
            `👉 *Escribe 4* para que nuestros agentes creen una nueva idea o *5* para planificar 2 semanas.` +
            multiAccountFooter;
        } else {
          let list = '';
          upcomingPosts.forEach((p, idx) => {
            const dateObj = p.scheduledFor?.toDate ? p.scheduledFor.toDate() : new Date(p.scheduledFor);
            const dateFormatted = format(dateObj, "EEEE d 'de' MMMM, HH:mm", { locale: es });
            const typeEmoji = (p.type || '').toLowerCase().includes('reel') ? '🎬' : '🖼️';
            const statusTag = p.status === 'confirmed' ? '⏳ Agendado' : '⏸️ Borrador pendiente';
            const styleLine = p.visualStyle ? `🎨 *Estilo visual:* ${p.visualStyle}\n` : '';
            const networksLine = p.networks && p.networks.length > 0 ? `📱 *Redes:* ${formatNetworks(p.networks)}\n` : '';
            list += `*${idx + 1}.* ${typeEmoji} *${p.type || 'Post'}* (${statusTag})\n` +
                    `📅 ${dateFormatted}\n` +
                    styleLine +
                    networksLine +
                    `📝 "${(p.idea || p.copy || p.postText || '').slice(0, 100)}..."\n\n`;
          });

          replyText =
            `📅 *Próximas publicaciones para ${businessName}:*\n\n` +
            list +
            `_Escribe *6* si deseas confirmar borradores pendientes, o *0* para volver al menú._` +
            multiAccountFooter;
        }
        break;
      }

      // ----------------------------------------------------
      // OPCIÓN 2: Ver posts publicados
      // ----------------------------------------------------
      case '2': {
        const postsSnap = await adminDb
          .collection('social_posts')
          .where('userId', '==', userId)
          .where('status', '==', 'published')
          .get();

        const publishedPosts = postsSnap.docs
          .map((d) => ({ id: d.id, ...d.data() } as any))
          .filter((p) => !p.profileId || p.profileId === profileId)
          .sort((a, b) => {
            const timeA = a.publishedAt?.toDate ? a.publishedAt.toDate().getTime() : (a.scheduledFor?.toDate ? a.scheduledFor.toDate().getTime() : (a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0));
            const timeB = b.publishedAt?.toDate ? b.publishedAt.toDate().getTime() : (b.scheduledFor?.toDate ? b.scheduledFor.toDate().getTime() : (b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0));
            return timeB - timeA;
          })
          .slice(0, 5);

        if (publishedPosts.length === 0) {
          replyText =
            `📭 *Historial de ${businessName}:*\n\n` +
            `Aún no hay publicaciones enviadas automáticamente desde Santisoft.\n\n` +
            `_Escribe *1* para revisar lo que está agendado o *0* para el menú._` +
            multiAccountFooter;
        } else {
          let list = '';
          publishedPosts.forEach((p, idx) => {
            const dateObj = p.publishedAt?.toDate ? p.publishedAt.toDate() : (p.scheduledFor?.toDate ? p.scheduledFor.toDate() : new Date());
            const dateFormatted = format(dateObj, "d 'de' MMM, HH:mm", { locale: es });
            const styleLine = p.visualStyle ? `🎨 *Estilo visual:* ${p.visualStyle}\n` : '';
            const networksLine = p.networks && p.networks.length > 0 ? `📱 *Redes:* ${formatNetworks(p.networks)}\n` : '';
            list += `*${idx + 1}.* ✅ *Publicado el ${dateFormatted}*\n` +
                    styleLine +
                    networksLine +
                    `📝 "${(p.idea || p.copy || p.postText || '').slice(0, 85)}..."\n\n`;
          });

          replyText =
            `✅ *Últimas publicaciones de ${businessName}:*\n\n` +
            list +
            `_Tus redes se están actualizando con regularidad. Escribe *0* para volver al menú._` +
            multiAccountFooter;
        }
        break;
      }

      // ----------------------------------------------------
      // ----------------------------------------------------
      // OPCIÓN 3: Radar de Nicho y Tendencias
      // ----------------------------------------------------
      case '3': {
        const radarAnalysis = await generateNicheRadarAnalysis({
          businessName,
          niche: rubro,
          targetAudience: 'Público objetivo local',
          customKeywords: '',
        });

        const topTrends = (radarAnalysis.trends || []).slice(0, 3);
        const topIdeas = (radarAnalysis.ideas || []).slice(0, 3);

        let trendsText = '';
        topTrends.forEach((t: any, i: number) => {
          trendsText += `🔹 *${t.topic || t.title}:* ${t.whyTrending || t.description}\n`;
        });

        let ideasText = '';
        topIdeas.forEach((id: any, i: number) => {
          ideasText += `💡 *Idea ${i + 1} (${id.format || 'Reel'}):* "${id.title || id.hook}"\n`;
        });

        // Guardar contexto del radar en la sesión para encadenar con opción 4 o 5
        await chatDocRef.set({
          lastRadarContext: {
            rubro,
            trends: topTrends.map((t: any) => t.topic || t.title),
            ideas: topIdeas.map((id: any) => ({
              title: id.title || id.hook,
              format: id.format || 'Post',
            })),
          },
          lastAction: '3',
          updatedAt: new Date(),
        }, { merge: true });

        replyText =
          `📡 *Radar de Nicho para ${rubro} (${businessName})*\n\n` +
          `🔥 *Tendencias detectadas por nuestros agentes:*\n` +
          trendsText +
          `\n🎯 *Propuestas para aprovechar hoy:*\n` +
          ideasText +
          `\n━━━━━━━━━━━━━━━\n` +
          `🎯 *¿Cómo deseas aprovechar estas oportunidades?*\n` +
          `• Responde *4* para crear un post puntual (o *4 1*, *4 2*, *4 3* para elegir una de las ideas).\n` +
          `• Responde *5* para planificar una estrategia de 1 semana (3 posts agendados) inspirada en este radar.\n` +
          `• O escribe *0* para volver al menú principal.` +
          multiAccountFooter;
        break;
      }

      // ----------------------------------------------------
      // OPCIÓN 4: Crear nuevo post puntual (Ahora vs Continuación)
      // ----------------------------------------------------
      case '4': {
        const trialStatus = checkUserTrialStatus(currentAccount.userDoc, currentAccount.email);
        if (trialStatus.isExpired) {
          replyText =
            `🔒 *Tu período de prueba de 7 días ha finalizado*\n\n` +
            `Tus redes sociales y publicaciones creadas siguen *100% guardadas y seguras* en tu cuenta.\n\n` +
            `Para continuar creando, programando y publicando contenido en piloto automático con nuestros agentes, activa uno de nuestros planes:\n\n` +
            `• *Plan Esencial:* $59.990 CLP/mes (15 posts + historias)\n` +
            `• *Plan Crecimiento:* $99.990 CLP/mes (30 posts + Reels + TikTok + Ads)\n\n` +
            `👉 Elige tu plan en: https://socialpilot.cl/#planes\n` +
            `O si prefieres, responde *ASESOR* y te ayudamos a activarlo ahora mismo.` +
            multiAccountFooter;
          break;
        }

        let userPrompt = text.replace(/^4\s*/i, '').trim();

        // Si el usuario eligió una idea del radar ("4 1", "4 2", "4 3", o solo "1", "2")
        const radarCtx = chatData?.lastRadarContext;
        const matchNumber = userPrompt.match(/^[1-3]$/);
        if (matchNumber && radarCtx?.ideas?.[parseInt(matchNumber[0], 10) - 1]) {
          const selected = radarCtx.ideas[parseInt(matchNumber[0], 10) - 1];
          userPrompt = selected.title;
        } else if (!userPrompt && chatData?.lastAction === '3' && radarCtx?.ideas?.[0]) {
          userPrompt = radarCtx.ideas[0].title;
        }

        const model = getFreeModel(
          undefined,
          `Eres un copywriter profesional de redes sociales para PyMEs en Chile y LATAM.
Aplica obligatoriamente el principio humanize:
- Habla de tú a tú, directo, con voz cálida y cercana.
- CERO muletillas de IA (prohibido "en el vertiginoso mundo", "en conclusión", "desbloquea el potencial", "sumérgete en", etc.).
- NUNCA menciones que eres una IA o Inteligencia Artificial. Habla como "nuestros agentes".
- Sé directo, usa 1 o 2 emojis naturales y sugiere 4 hashtags al final.`
        );

        const promptText = userPrompt
          ? `Crea un post para el negocio "${businessName}" del rubro "${rubro}". Tema específico solicitado por el cliente: "${userPrompt}".`
          : `Crea una publicación atractiva para el negocio "${businessName}" del rubro "${rubro}", enfocada en destacar sus productos o servicios esta semana.`;

        const result = await model.generateContent(promptText);
        const generatedCopy = result.response.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';

        // Detección de inmediatez solicitada por el usuario
        const wantsNow = /ahora|hoy|ya|inmediat|urgente|ahorita/i.test(cleanInput);
        const continuity = await getNextScheduleSlotServer({ userId, profileId, targetHour: 18 });

        // Detección de redes específicas solicitadas en el prompt o predeterminadas
        let chosenNetworks: string[] | null = null;
        if (userPrompt) {
          const detected = extractNetworksFromPhrase(userPrompt);
          if (detected.length > 0 && /\b(solo|para|en|redes|únicamente|unicamente)\b/i.test(userPrompt)) {
            chosenNetworks = detected;
          }
        }
        const targetNetworks = chosenNetworks && chosenNetworks.length > 0
          ? chosenNetworks
          : getDefaultPostNetworks(currentAccount.profileDoc, currentAccount.userDoc);

        let scheduledDate = new Date(Date.now() + 2 * 60 * 1000);
        let publishMode = 'now';

        if (!wantsNow && !continuity.hasFuturePosts) {
          scheduledDate = continuity.nextAvailableDate;
          publishMode = 'tomorrow';
        } else if (!wantsNow && continuity.hasFuturePosts) {
          publishMode = 'ask_or_now';
        }

        const newPostRef = await adminDb.collection('social_posts').add({
          userId,
          profileId,
          businessName,
          idea: userPrompt || `Publicación destacada para ${businessName}`,
          postText: generatedCopy,
          copy: generatedCopy,
          type: 'Post',
          scheduledFor: scheduledDate,
          queueDate: continuity.nextAvailableDate,
          publishMode,
          networks: targetNetworks,
          status: 'pending',
          createdAt: new Date(),
          generatedBy: 'whatsapp_post',
        });

        // Guardar el ID directamente en la sesión del chat para recuperarlo sin depender de índices de cuenta
        await chatDocRef.set({
          lastPendingPostId: newPostRef.id,
          lastPendingPostIds: [newPostRef.id],
          lastPendingUserId: userId,
          lastPendingProfileId: profileId,
          lastPendingBusinessName: businessName,
          activeAccountIndex: activeIndex,
          lastAction: '4',
          updatedAt: new Date(),
        }, { merge: true });

        const networksBlock =
          `📱 *Redes asociadas a este post:*\n` +
          `${formatNetworksBulletList(targetNetworks)}\n\n`;

        const networksHelp =
          `⚙️ *¿Modificar redes de este post?*\n` +
          buildAddNetworkHint(profileDoc, userDoc, targetNetworks) +
          `• Desasociar: escribe *-facebook* (o la que quieras quitar)`;

        if (wantsNow) {
          replyText =
            `✨ *Propuesta creada por nuestros agentes para ${businessName}:*\n\n` +
            `${generatedCopy}\n\n` +
            `━━━━━━━━━━━━━━━\n` +
            `⚡ *Momento de publicación:* Inmediato (AHORA)\n` +
            networksBlock +
            `👉 *Responde 6* para aprobar y publicar de inmediato.\n\n` +
            networksHelp +
            multiAccountFooter;
        } else if (continuity.hasFuturePosts) {
          const nextDateFormatted = format(continuity.nextAvailableDate, "EEEE d 'de' MMMM, HH:mm", { locale: es });
          replyText =
            `✨ *Propuesta creada por nuestros agentes para ${businessName}:*\n\n` +
            `${generatedCopy}\n\n` +
            `━━━━━━━━━━━━━━━\n` +
            networksBlock +
            `📅 *¿Cuándo prefieres que se publique?*\n` +
            `• Responde *6* para publicarlo *AHORA* de inmediato.\n` +
            `• Responde *6 COLA* para sumarlo a tu calendario agendado (*${nextDateFormatted} hrs*).\n\n` +
            networksHelp +
            multiAccountFooter;
        } else {
          replyText =
            `✨ *Propuesta creada por nuestros agentes para ${businessName}:*\n\n` +
            `${generatedCopy}\n\n` +
            `━━━━━━━━━━━━━━━\n` +
            networksBlock +
            `📅 *¿Cuándo prefieres que se publique?*\n` +
            `• Responde *6* para agendarlo para *mañana a las 18:00 hrs*.\n` +
            `• Responde *6 AHORA* para publicarlo de inmediato.\n\n` +
            networksHelp +
            multiAccountFooter;
        }
        break;
      }

      // ----------------------------------------------------
      // OPCIÓN 5: Planificar Estrategia (1 o 2 Semanas) 🗓️
      // ----------------------------------------------------
      case '5': {
        const trialStatus = checkUserTrialStatus(currentAccount.userDoc, currentAccount.email);
        if (trialStatus.isExpired) {
          replyText =
            `🔒 *Tu período de prueba de 7 días ha finalizado*\n\n` +
            `Tus redes sociales y publicaciones creadas siguen *100% guardadas y seguras* en tu cuenta.\n\n` +
            `Para continuar planificando estrategias y programando contenido en piloto automático con nuestros agentes, activa uno de nuestros planes:\n\n` +
            `• *Plan Esencial:* $59.990 CLP/mes (15 posts + historias)\n` +
            `• *Plan Crecimiento:* $99.990 CLP/mes (30 posts + Reels + TikTok + Ads)\n\n` +
            `👉 Elige tu plan en: https://socialpilot.cl/#planes\n` +
            `O si prefieres, responde *ASESOR* y te ayudamos a activarlo ahora mismo.` +
            multiAccountFooter;
          break;
        }

        const userTopic = text.replace(/^5\s*/i, '').trim();

        // Determinar si la estrategia es de 1 semana o 2 semanas
        const isOneWeek =
          cleanInput.includes('1') ||
          cleanInput.includes('una') ||
          cleanInput.includes('1 semana') ||
          (cleanInput.includes('semana') && !cleanInput.includes('2')) ||
          (chatData?.lastAction === '3' && !cleanInput.includes('2'));

        const targetWeeks = isOneWeek ? 1 : 2;
        const postCount = isOneWeek ? 3 : 5;
        const dayOffsets = isOneWeek ? [0, 2, 4] : [0, 3, 6, 9, 12];
        const strategyTag = isOneWeek ? 'whatsapp_strategy_1week' : 'whatsapp_strategy_2weeks';

        // 1. Obtener continuidad del calendario
        const continuity = await getNextScheduleSlotServer({ userId, profileId, targetHour: 18 });
        const baseDate = continuity.hasFuturePosts
          ? new Date(continuity.nextAvailableDate)
          : new Date(Date.now() + 24 * 60 * 60 * 1000);
        baseDate.setHours(18, 0, 0, 0);

        // Detección de redes específicas solicitadas en el topic o predeterminadas
        let chosenStrategyNetworks: string[] | null = null;
        if (userTopic) {
          const detected = extractNetworksFromPhrase(userTopic);
          if (detected.length > 0 && /\b(solo|para|en|redes|únicamente|unicamente)\b/i.test(userTopic)) {
            chosenStrategyNetworks = detected;
          }
        }
        const strategyNetworks = chosenStrategyNetworks && chosenStrategyNetworks.length > 0
          ? chosenStrategyNetworks
          : getDefaultPostNetworks(currentAccount.profileDoc, currentAccount.userDoc);

        const systemInstruction = `Eres un estratega senior de contenidos y copywriter para redes sociales de PyMEs en Chile y LATAM.
Aplica obligatoriamente las reglas de humanización:
- Tono directo ("tú a tú"), cercano, profesional y fresco.
- CERO muletillas de IA (prohibido "en el vertiginoso mundo actual", "en conclusión", "desbloquea el potencial", "sumérgete en", etc.).
- NUNCA uses los términos "IA" o "Inteligencia Artificial"; habla siempre de "nuestros agentes" o del equipo.
- Cada copy debe estar listo para Instagram y Facebook, con 1 o 2 emojis naturales y 4 hashtags al final.`;

        // Contexto de radar si está disponible
        const radarCtx = chatData?.lastRadarContext;
        let contextAddition = '';
        if (radarCtx?.trends?.length) {
          contextAddition = `Inspirado en las siguientes tendencias del radar de nicho: ${radarCtx.trends.join(', ')}. Ideas detectadas: ${radarCtx.ideas?.map((i: any) => i.title).join(' | ')}.`;
        }

        const promptText = `Diseña un plan editorial estratégico de ${targetWeeks} semana${targetWeeks > 1 ? 's' : ''} (${postCount} publicaciones) para el negocio "${businessName}" del rubro "${rubro}".
${userTopic ? `Enfoque o tema especial pedido por el cliente: "${userTopic}".` : 'Enfoque: destacar el valor del negocio, responder dudas frecuentes de clientes, generar confianza y llamados claros a cotizar o contactar.'}
${contextAddition}

Distribución del contenido:
${isOneWeek
  ? `Post 1: Consejo práctico o tip del rubro que resuelva una duda típica.
Post 2: Error común que comete la gente y cómo solucionarlo con ${businessName}.
Post 3: Llamado directo a la acción o beneficio concreto para cotizar/agendar.`
  : `Post 1: Consejo o tip práctico del rubro que resuelva un dolor típico del cliente.
Post 2: Error común que la gente comete y cómo solucionarlo con ${businessName}.
Post 3: Prueba social, caso de éxito o beneficio concreto contado con calidez.
Post 4: Pregunta de debate o interacción que invite a comentar a la comunidad.
Post 5: Oferta clara o llamado a cotizar/escribir por mensaje directo (DM o WhatsApp).`
}

Responde ÚNICAMENTE un objeto JSON válido con este formato:
{
  "posts": [
    {
      "theme": "Título o tema (máx 6 palabras)",
      "hook": "Gancho inicial llamativo (1 frase)",
      "copy": "Texto completo del post listo para publicar, humanizado, con emojis y 4 hashtags al final.",
      "type": "Post"
    }
  ]
}`;

        let generatedPosts: Array<{ theme: string; hook: string; copy: string; type?: string }> = [];

        try {
          const rawJson = await generateFreeText(promptText, systemInstruction, true, undefined, 'strategy_generation');
          const cleanJson = rawJson.replace(/```json\n?|\n?```/g, '').trim();
          const parsed = JSON.parse(cleanJson);
          if (Array.isArray(parsed.posts) && parsed.posts.length > 0) {
            generatedPosts = parsed.posts.slice(0, postCount);
          }
        } catch (err) {
          console.warn('Error generando estrategia con Gemini, aplicando fallback estructurado:', err);
        }

        if (generatedPosts.length === 0) {
          const fallbackPool = [
            {
              theme: `Tip práctico de ${rubro}`,
              hook: `¿Sabías que este pequeño hábito puede cambiar tus resultados por completo?`,
              copy: `En ${businessName} creemos que los grandes cambios empiezan con decisiones simples. Un consejo que siempre damos a nuestros clientes: enfócate en la constancia antes que en la perfección.\n\n¿Qué hábito te ha servido más a ti? Déjanos un comentario. 👇\n\n#Tips #${rubro.replace(/\s+/g, '')} #Santisoft #${businessName.replace(/\s+/g, '')}`,
              type: 'Post',
            },
            {
              theme: `El error más común en ${rubro}`,
              hook: `El 80% comete este error al empezar y termina perdiendo tiempo valioso.`,
              copy: `Muchas veces queremos hacer todo a la vez y nos olvidamos de lo esencial. En ${businessName} te ayudamos a simplificar tus procesos para que te enfoques en lo que de verdad importa.\n\nEscríbenos por mensaje directo si quieres que te asesoremos. 📩\n\n#Soluciones #${rubro.replace(/\s+/g, '')} #PyME #Consejos`,
              type: 'Post',
            },
            {
              theme: `Beneficio clave`,
              hook: `Así es cómo nuestros clientes ganan tranquilidad cada semana.`,
              copy: `Contar con el respaldo de ${businessName} te permite delegar con confianza. Nos encargamos de que todo funcione como reloj suizo para que tú disfrutes de los resultados.\n\nRevisa más detalles en el enlace de nuestra bio. 🔗\n\n#Tranquilidad #Resultados #${businessName.replace(/\s+/g, '')} #Chile`,
              type: 'Post',
            },
            {
              theme: `Pregunta a la comunidad`,
              hook: `Pregunta rápida: ¿Qué es lo primero que buscas en un servicio de este tipo?`,
              copy: `Nos interesa mucho saber qué opinas. Para nosotros la experiencia de cada cliente es prioridad absoluta.\n\nResponde en un comentario: ¿Rapidez, cercanía o precio? Te leemos. 👀\n\n#Comunidad #Conversación #${rubro.replace(/\s+/g, '')} #Opinión`,
              type: 'Post',
            },
            {
              theme: `Llamado a la acción`,
              hook: `¡Cotiza con nosotros esta semana y asegura tu atención personalizada!`,
              copy: `¿Listo para dar el siguiente paso con ${businessName}? Nuestro equipo está preparado para ayudarte a alcanzar tus metas.\n\nHaz clic en el enlace de nuestro perfil o envíanos un WhatsApp directo. 📲\n\n#Cotizaciones #Oferta #${businessName.replace(/\s+/g, '')} #Servicios`,
              type: 'Post',
            },
          ];
          generatedPosts = fallbackPool.slice(0, postCount);
        }

        const newPostIds: string[] = [];
        let summaryList = '';

        for (let i = 0; i < generatedPosts.length; i++) {
          const p = generatedPosts[i];
          const postDate = new Date(baseDate.getTime() + (dayOffsets[i] || i * 2) * 24 * 60 * 60 * 1000);
          postDate.setHours(18, 0, 0, 0);

          const postRef = await adminDb.collection('social_posts').add({
            userId,
            profileId,
            businessName,
            idea: `${p.theme}: ${p.hook}`,
            postText: p.copy,
            copy: p.copy,
            type: p.type || 'Post',
            scheduledFor: postDate,
            queueDate: postDate,
            publishMode: 'queue',
            networks: strategyNetworks,
            status: 'pending',
            generatedBy: strategyTag,
            createdAt: new Date(),
          });

          newPostIds.push(postRef.id);

          const dateStr = format(postDate, "EEEE d 'de' MMMM", { locale: es });
          summaryList += `*${i + 1}.* 📅 *${dateStr} (18:00 hrs)*\n` +
                         `📌 *${p.theme}*\n` +
                         `📝 "${p.hook}"\n\n`;
        }

        await chatDocRef.set({
          lastPendingPostIds: newPostIds,
          lastPendingPostId: newPostIds[0],
          lastPendingUserId: userId,
          lastPendingProfileId: profileId,
          lastPendingBusinessName: businessName,
          activeAccountIndex: activeIndex,
          lastAction: '5',
          updatedAt: new Date(),
        }, { merge: true });

        const continuityNote = continuity.hasFuturePosts
          ? `_(Inicia a continuación de tu último post agendado)_`
          : `_(Inicia a partir de mañana)_`;

        replyText =
          `🗓️ *Estrategia de ${targetWeeks} semana${targetWeeks > 1 ? 's' : ''} para ${businessName}*\n` +
          `${continuityNote}\n\n` +
          `Nuestros agentes estructuraron un calendario continuo de ${postCount} publicaciones estratégicas:\n\n` +
          summaryList +
          `━━━━━━━━━━━━━━━\n` +
          `📱 *Redes asociadas a esta estrategia:*\n` +
          `${formatNetworksBulletList(strategyNetworks)}\n\n` +
          `👉 *Responde 6* para aprobar toda la estrategia y que quede agendada en tu calendario.\n\n` +
          `⚙️ *¿Modificar redes?*\n` +
          buildAddNetworkHint(profileDoc, userDoc, strategyNetworks) +
          `• Desasociar: escribe *-facebook* (o la que quieras quitar)\n\n` +
          `👉 Puedes ver y editar cada texto completo en tu panel web:\n` +
          `https://socialpilot.cl/panel\n\n` +
          `_Escribe *0* para volver al menú principal._` +
          multiAccountFooter;
        break;
      }

      // ----------------------------------------------------
      // GESTIÓN DE REDES SOCIALES PARA POSTS PENDIENTES
      // ----------------------------------------------------
      case 'redes': {
        // 1. Localizar posts pendientes en la sesión o Firestore
        const sessionPostIds: string[] = Array.isArray(chatData?.lastPendingPostIds) && chatData.lastPendingPostIds.length > 0
          ? chatData.lastPendingPostIds
          : (chatData?.lastPendingPostId ? [chatData.lastPendingPostId] : []);

        let pendingDocs: Array<{ id: string; ref: any; data: () => any }> = [];

        if (sessionPostIds.length > 0) {
          for (const pId of sessionPostIds) {
            const pSnap = await adminDb.collection('social_posts').doc(pId).get();
            if (pSnap.exists) {
              const pData = pSnap.data();
              if (pData?.status === 'pending') {
                pendingDocs.push({
                  id: pSnap.id,
                  ref: pSnap.ref,
                  data: () => pData,
                });
              }
            }
          }
        }

        if (pendingDocs.length === 0) {
          const userIdsToSearch = Array.from(new Set([userId, ...matchedAccounts.map((a) => a.userId)]));
          for (const uId of userIdsToSearch) {
            const snap = await adminDb
              .collection('social_posts')
              .where('userId', '==', uId)
              .where('status', '==', 'pending')
              .get();

            snap.docs.forEach((d) => {
              const pData = d.data();
              if (!pData.profileId || pData.profileId === profileId || userIdsToSearch.length === 1) {
                pendingDocs.push({
                  id: d.id,
                  ref: d.ref,
                  data: () => pData,
                });
              }
            });
          }
        }

        const defaultNetworks = getDefaultPostNetworks(currentAccount.profileDoc, currentAccount.userDoc);

        if (pendingDocs.length === 0) {
          replyText =
            `📱 *Gestión de Redes Sociales (${businessName})*\n\n` +
            `Actualmente no tienes publicaciones pendientes de aprobación para modificar.\n\n` +
            `🔗 *Tus redes predeterminadas son:*\n${formatNetworksBulletList(defaultNetworks)}\n\n` +
            `👉 *Escribe 4* para crear una nueva publicación (ej: _"4 Post sobre tips solo en instagram"_) o *1* para revisar tus publicaciones agendadas.` +
            multiAccountFooter;
          break;
        }

        // Post de referencia
        const firstPost = pendingDocs[0].data();
        let currentNetworks: string[] = Array.isArray(firstPost.networks) && firstPost.networks.length > 0
          ? [...firstPost.networks]
          : [...defaultNetworks];

        let targetNetworks: string[] = [];

        const isSolo = /\b(solo|unicamente|solamente)\b/i.test(cleanInput);
        const isAdd = cleanInput.startsWith('+') || /\b(agregar|sumar|asociar|incluir|anadir|añadir)\b/i.test(cleanInput);
        const isRemove = cleanInput.startsWith('-') || /\b(desasociar|desvincular|quitar|sacar|sin|eliminar|remover)\b/i.test(cleanInput);
        const mentioned = extractNetworksFromPhrase(cleanInput);

        if (isSolo && mentioned.length > 0) {
          targetNetworks = mentioned;
        } else if (isAdd && mentioned.length > 0) {
          targetNetworks = Array.from(new Set([...currentNetworks, ...mentioned]));
        } else if (isRemove && mentioned.length > 0) {
          targetNetworks = currentNetworks.filter((n) => !mentioned.includes(n));
          if (targetNetworks.length === 0) {
            replyText =
              `⚠️ *Atención en ${businessName}:*\n\n` +
              `El post no puede quedar sin ninguna red asignada.\n` +
              `Debes mantener al menos una red activa (por ejemplo: Instagram o Facebook).\n\n` +
              `📱 *Redes activas actuales:*\n${formatNetworksBulletList(currentNetworks)}\n\n` +
              `👉 Responde *6* para aprobar o indica qué red deseas mantener.` +
              multiAccountFooter;
            break;
          }
        } else if (mentioned.length > 0) {
          targetNetworks = mentioned;
        } else {
          // El usuario solo puso "redes" o no especificó ninguna válida
          replyText =
            `📱 *Redes asociadas a este post (${businessName}):*\n\n` +
            `${formatNetworksBulletList(currentNetworks)}\n\n` +
            `━━━━━━━━━━━━━━━\n` +
            `⚙️ *¿Deseas modificar las redes de este post?*\n` +
            buildAddNetworkHint(profileDoc, userDoc) +
            `• Para desasociar: escribe *-facebook* (o la que quieras quitar)\n\n` +
            `👉 O responde *6* para publicar *AHORA* (o *6 COLA* para agendar).` +
            multiAccountFooter;
          break;
        }

        // Actualizar en Firestore para todos los pendientes
        for (const pDoc of pendingDocs) {
          await pDoc.ref.update({
            networks: targetNetworks,
            updatedAt: new Date(),
          });
        }

        const countText = pendingDocs.length > 1
          ? `en tus *${pendingDocs.length} publicaciones pendientes*`
          : `para este post`;

        replyText =
          `✅ *Redes actualizadas con éxito ${countText} (${businessName}):*\n\n` +
          `📱 *Redes asociadas:*\n` +
          `${formatNetworksBulletList(targetNetworks)}\n\n` +
          `━━━━━━━━━━━━━━━\n` +
          `👉 *Responde 6* para publicar *AHORA* de inmediato.\n` +
          `👉 *Responde 6 COLA* para agendar en la fecha programada.\n\n` +
          `⚙️ _Puedes agregar (+red) o desasociar (-red) cuando desees._` +
          multiAccountFooter;
        break;
      }

      // ----------------------------------------------------
      // OPCIÓN 6: Aprobar posts pendientes (Ahora vs Cola)
      // ----------------------------------------------------
      case '6': {
        const trialStatus = checkUserTrialStatus(currentAccount.userDoc, currentAccount.email);
        if (trialStatus.isExpired) {
          replyText =
            `🔒 *Tu período de prueba de 7 días ha finalizado*\n\n` +
            `Tus redes sociales y publicaciones pendientes siguen *100% guardadas y seguras* en tu cuenta.\n\n` +
            `Para aprobar y publicar contenido en piloto automático con nuestros agentes, activa uno de nuestros planes:\n\n` +
            `• *Plan Esencial:* $59.990 CLP/mes (15 posts + historias)\n` +
            `• *Plan Crecimiento:* $99.990 CLP/mes (30 posts + Reels + TikTok + Ads)\n\n` +
            `👉 Elige tu plan en: https://socialpilot.cl/#planes\n` +
            `O si prefieres, responde *ASESOR* y te ayudamos a activarlo ahora mismo.` +
            multiAccountFooter;
          break;
        }

        const wantsQueue = cleanInput.includes('cola') || cleanInput.includes('agendar') || cleanInput.includes('calendario');
        const wantsNow = cleanInput.includes('ahora') || cleanInput.includes('ya') || cleanInput.includes('inmediat') || cleanInput === '6 ahora';

        // 1. Prioridad: Buscar los IDs registrados directamente en la sesión del chat
        const sessionPostIds: string[] = Array.isArray(chatData?.lastPendingPostIds) && chatData.lastPendingPostIds.length > 0
          ? chatData.lastPendingPostIds
          : (chatData?.lastPendingPostId ? [chatData.lastPendingPostId] : []);

        let pendingDocs: Array<{ id: string; ref: any; data: () => any }> = [];

        if (sessionPostIds.length > 0) {
          for (const pId of sessionPostIds) {
            const pSnap = await adminDb.collection('social_posts').doc(pId).get();
            if (pSnap.exists) {
              const pData = pSnap.data();
              if (pData?.status === 'pending') {
                pendingDocs.push({
                  id: pSnap.id,
                  ref: pSnap.ref,
                  data: () => pData,
                });
              }
            }
          }
        }

        // 2. Fallback: Buscar en Firestore si no había IDs en sesión o ya no están pendientes
        if (pendingDocs.length === 0) {
          const userIdsToSearch = Array.from(new Set([userId, ...matchedAccounts.map((a) => a.userId)]));
          for (const uId of userIdsToSearch) {
            const snap = await adminDb
              .collection('social_posts')
              .where('userId', '==', uId)
              .where('status', '==', 'pending')
              .get();

            snap.docs.forEach((d) => {
              const pData = d.data();
              if (!pData.profileId || pData.profileId === profileId || userIdsToSearch.length === 1) {
                pendingDocs.push({
                  id: d.id,
                  ref: d.ref,
                  data: () => pData,
                });
              }
            });
          }
        }

        if (pendingDocs.length === 0) {
          replyText =
            `👍 *Todo al día en ${businessName}:*\n\n` +
            `No tienes publicaciones pendientes de aprobación en este momento.\n\n` +
            `_Escribe *1* para revisar los posts que ya están agendados, *4* para crear uno nuevo o *5* para planificar 2 semanas._` +
            multiAccountFooter;
        } else if (pendingDocs.length === 1) {
          // Aprobación de un único post puntual
          const postDoc = pendingDocs[0];
          const p = postDoc.data();
          const targetBusinessName = p.businessName || chatData?.lastPendingBusinessName || businessName;
          let targetDate: Date;

          if (wantsQueue) {
            if (p.queueDate) {
              const rawQueue = p.queueDate.toDate ? p.queueDate.toDate() : new Date(p.queueDate);
              targetDate = rawQueue.getTime() > Date.now() + 5 * 60 * 1000 ? rawQueue : new Date(Date.now() + 24 * 60 * 60 * 1000);
            } else {
              const cont = await getNextScheduleSlotServer({ userId: p.userId || userId, profileId: p.profileId || profileId, targetHour: 18 });
              targetDate = cont.nextAvailableDate;
            }
          } else if (wantsNow || p.publishMode === 'now' || p.publishMode === 'ask_or_now') {
            targetDate = new Date(Date.now() + 60 * 1000);
          } else {
            const rawSched = p.scheduledFor?.toDate ? p.scheduledFor.toDate() : new Date(p.scheduledFor || Date.now() + 60 * 1000);
            targetDate = rawSched.getTime() > Date.now() + 5 * 60 * 1000 ? rawSched : new Date(Date.now() + 60 * 1000);
          }

          await enqueuePostTask(postDoc.id, targetDate);
          await postDoc.ref.update({
            status: 'confirmed',
            scheduledFor: targetDate,
            publishError: null,
            confirmedAt: new Date(),
            confirmedVia: 'whatsapp',
          });

          // Limpiar el post pendiente de la sesión
          await chatDocRef.set({
            lastPendingPostId: null,
            lastPendingPostIds: [],
          }, { merge: true });

          const isImmediate = targetDate.getTime() <= Date.now() + 5 * 60 * 1000;
          const dateFormatted = format(targetDate, "EEEE d 'de' MMMM 'a las' HH:mm", { locale: es });
          const ideaSnippet = (p.idea || p.copy || p.postText || '').slice(0, 95);
          const postNets = formatNetworks(p.networks || ['instagram', 'facebook']);

          if (isImmediate) {
            replyText =
              `🚀 *¡Publicación aprobada para salir AHORA en ${targetBusinessName}!* ⚡\n\n` +
              `Nuestros agentes están despachando tu contenido a ${postNets} en este mismo instante.\n\n` +
              `📝 *Contenido:* "${ideaSnippet}..."\n\n` +
              `_En breves momentos estará visible en tus redes. Escribe *1* para ver tu calendario o *2* para el historial._` +
              multiAccountFooter;
          } else {
            replyText =
              `🎉 *¡Publicación agendada con éxito para ${targetBusinessName}!* 📅\n\n` +
              `📅 *Fecha de publicación:* ${dateFormatted} hrs (continuación de tu calendario agendado).\n` +
              `📱 *Redes vinculadas:* ${postNets}\n` +
              `📝 *Contenido agendado:*\n"${ideaSnippet}..."\n\n` +
              `✅ Nuestros agentes la publicarán automáticamente en la fecha indicada. Ya puedes visualizarla en tu panel web:\n` +
              `https://socialpilot.cl/panel` +
              multiAccountFooter;
          }
        } else {
          // Aprobación múltiple (estrategia de 2 semanas o lote)
          const targetBusinessName = chatData?.lastPendingBusinessName || businessName;
          const confirmedDates: Date[] = [];

          for (const postDoc of pendingDocs) {
            const p = postDoc.data();
            let targetDate = p.scheduledFor?.toDate ? p.scheduledFor.toDate() : new Date(p.scheduledFor || Date.now() + 24 * 60 * 60 * 1000);
            if (targetDate.getTime() <= Date.now() + 5 * 60 * 1000) {
              targetDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
            }
            confirmedDates.push(targetDate);

            await enqueuePostTask(postDoc.id, targetDate);
            await postDoc.ref.update({
              status: 'confirmed',
              scheduledFor: targetDate,
              publishError: null,
              confirmedAt: new Date(),
              confirmedVia: 'whatsapp',
            });
          }

          // Limpiar la lista de pendientes de la sesión
          await chatDocRef.set({
            lastPendingPostId: null,
            lastPendingPostIds: [],
          }, { merge: true });

          confirmedDates.sort((a, b) => a.getTime() - b.getTime());
          const firstDateStr = format(confirmedDates[0], "d 'de' MMMM", { locale: es });
          const lastDateStr = format(confirmedDates[confirmedDates.length - 1], "d 'de' MMMM", { locale: es });
          const sampleNetworks = pendingDocs[0]?.data()?.networks || ['instagram', 'facebook'];
          const strategyType = pendingDocs.length > 3 ? '2 semanas' : '1 semana';

          replyText =
            `🎉 *¡Estrategia de ${strategyType} agendada con éxito para ${targetBusinessName}!* 🗓️\n\n` +
            `Se han confirmado *${pendingDocs.length} publicaciones* en tu calendario:\n` +
            `📅 *Período cubierto:* Del ${firstDateStr} al ${lastDateStr}\n` +
            `📱 *Redes vinculadas:* ${formatNetworks(sampleNetworks)}\n\n` +
            `Nuestros agentes se encargarán de despachar cada post en su fecha y hora asignada de forma totalmente automática. 🚀\n\n` +
            `✅ Puedes revisar o editar cada publicación en tu panel:\n` +
            `https://socialpilot.cl/panel` +
            multiAccountFooter;
        }
        break;
      }

      // ----------------------------------------------------
      // OPCIÓN 7: Ver Cuota y Estadísticas
      // ----------------------------------------------------
      case '7': {
        const [usedPosts, maxPosts, maxVideos] = await Promise.all([
          getQuotaUsageAdmin(userId, profileId).catch(() => 0),
          getPlanLimitAdmin(userPlan, email).catch(() => 20),
          getAiPlanLimitAdmin(userPlan, 'video', email).catch(() => 2),
        ]);

        const percentage = maxPosts > 0 && maxPosts < 99999 ? Math.round((usedPosts / maxPosts) * 100) : 0;
        const available = maxPosts >= 99999 ? 'Ilimitados' : Math.max(0, maxPosts - usedPosts);

        replyText =
          `📊 *Rendimiento y Cuota de ${businessName}*\n\n` +
          `💳 *Plan Actual:* ${userPlan.toUpperCase()}\n` +
          `📝 *Publicaciones Usadas este Mes:* ${usedPosts} de ${maxPosts >= 99999 ? '∞' : maxPosts} (${percentage}%)\n` +
          `✨ *Disponibles para el ciclo:* ${available}\n` +
          `🎬 *Límite de Reels/Videos:* ${maxVideos >= 99999 ? 'Ilimitados' : maxVideos}\n\n` +
          `_Tus agentes están operando de forma continua. Escribe *0* para ver el menú principal._` +
          multiAccountFooter;
        break;
      }

      // ----------------------------------------------------
      // OPCIÓN 8: Cambiar de cuenta (Fallback directo)
      // ----------------------------------------------------
      case '8': {
        if (hasMultipleAccounts) {
          let accountsList = '';
          matchedAccounts.forEach((acc, idx) => {
            const isCurrent = idx === activeIndex ? ' *(Actual)*' : '';
            accountsList += `*${idx + 1}.* ${acc.businessName} (${acc.rubro}) - _${acc.email}_${isCurrent}\n`;
          });

          replyText =
            `🏢 *Cuentas disponibles asociadas a tu teléfono:*\n\n` +
            accountsList +
            `\n👉 Responde con *C1*, *C2*, *C3*... para seleccionar la cuenta que deseas gestionar.\n` +
            `_Ejemplo: Escribe *C1* para elegir la primera opción._`;
        } else {
          replyText =
            `ℹ️ *Tu teléfono solo tiene vinculada la cuenta de ${businessName}.*\n\n` +
            `Si necesitas añadir otra cuenta o negocio, puedes hacerlo desde tu panel web en *Configuración > Perfiles*.\n\n` +
            `_Escribe *0* para volver al menú principal._`;
        }
        break;
      }

      // ----------------------------------------------------
      // OPCIÓN PLANES_INFO: Información y Selección de Planes
      // ----------------------------------------------------
      case 'planes_info': {
        let specificPlanDetail = '';

        if (/starter/i.test(cleanInput)) {
          specificPlanDetail =
            `⚡ *Plan Starter ($24.990 CLP/mes)*:\n` +
            `• 20 publicaciones en redes al mes\n` +
            `• 2 videos verticales para Reels y TikTok al mes\n` +
            `• 20 imágenes de impacto creadas por nuestros agentes\n` +
            `• Instagram y Facebook automáticos\n\n` +
            `¿Deseas activar el Plan Starter para *${businessName}*?\n` +
            `Responde *"ACTIVAR"* para proceder o escribe *0* para volver al menú.`;
        } else if (/growth/i.test(cleanInput)) {
          specificPlanDetail =
            `🚀 *Plan Growth ($44.990 CLP/mes)* ⭐ _El más recomendado_:\n` +
            `• 40 publicaciones al mes en todas tus redes\n` +
            `• 6 videos con locución y guión al mes\n` +
            `• 40 imágenes de alta calidad con nuestros agentes\n` +
            `• Bot de WhatsApp para revisar y aprobar publicaciones desde este chat\n` +
            `• 2 artículos de Blog SEO al mes\n\n` +
            `¿Deseas activar el Plan Growth para *${businessName}*?\n` +
            `Responde *"ACTIVAR"* para proceder o escribe *0* para volver al menú.`;
        } else if (/pro/i.test(cleanInput)) {
          specificPlanDetail =
            `👑 *Plan Pro ($89.990 CLP/mes)*:\n` +
            `• 80 publicaciones al mes\n` +
            `• 12 videos con locución y guión al mes\n` +
            `• 80 imágenes de alto impacto\n` +
            `• Bot de WhatsApp completo + Meta Ads integrado y Radar de Nicho\n` +
            `• 8 artículos de Blog SEO al mes\n\n` +
            `¿Deseas activar el Plan Pro para *${businessName}*?\n` +
            `Responde *"ACTIVAR"* para proceder o escribe *0* para volver al menú.`;
        } else if (/free|prueba/i.test(cleanInput)) {
          specificPlanDetail =
            `🎁 *Prueba Gratuita por 10 Días ($0)*:\n` +
            `• 5 publicaciones automáticas para tus redes\n` +
            `• 8 imágenes diseñadas por nuestros agentes\n` +
            `• 100% sin tarjeta de crédito ni compromisos\n\n` +
            `Tu cuenta actual de *${businessName}* tiene plan *${userPlan.toUpperCase()}*.\n` +
            `Si deseas activar una prueba para otro negocio, escríbenos el nombre de la nueva marca.`;
        } else {
          specificPlanDetail =
            `🚀 *Planes Disponibles de Automatización de Redes:*\n\n` +
            `🎁 *1. Prueba Gratuita ($0)*\n` +
            `• 5 publicaciones automáticas por 10 días sin tarjeta\n\n` +
            `⚡ *2. Plan Starter ($24.990 CLP/mes)*\n` +
            `• 20 publicaciones al mes + 2 videos para Reels/TikTok\n\n` +
            `🚀 *3. Plan Growth ($44.990 CLP/mes)* ⭐ _El más popular_\n` +
            `• 40 publicaciones al mes + 6 videos con locución + Bot de WhatsApp\n\n` +
            `👑 *4. Plan Pro ($89.990 CLP/mes)*\n` +
            `• 80 publicaciones al mes + 12 videos + Meta Ads y Radar de Nicho\n\n` +
            `Tu cuenta activa es: *${businessName}* (Plan actual: ${userPlan.toUpperCase()}).\n\n` +
            `👉 *¿Qué plan te gustaría activar?* Responde con el nombre (ej: *Starter*, *Growth*, *Pro*) para darte los pasos de activación o escribe *0* para ver tus opciones de gestión diaria.`;
        }

        replyText =
          `👋 *Información de Planes Santisoft:*\n\n` +
          specificPlanDetail +
          multiAccountFooter;
        break;
      }

      // ----------------------------------------------------
      // OPCIÓN 9: Carta Digital QR
      // ----------------------------------------------------
      case '9': {
        const menuUrl = `https://menu.socialpilot.cl/${userId}___${profileId}`;
        const menuEnabled = Boolean(profileDoc?.menuDigitalEnabled);
        replyText =
          `🍽️ *SocialPilot Carta Digital QR — ${businessName}*\n\n` +
          `Estado: ${menuEnabled ? '✅ *Activa y en línea*' : '⏸️ *Pausada*'}\n` +
          `🔗 Enlace público de tu carta:\n${menuUrl}\n\n` +
          `Puedes compartir este enlace por WhatsApp, ponerlo en tu bio de Instagram o imprimir tu código QR desde el panel en *Carta Digital QR*.\n\n` +
          `_Escribe *0* para volver al menú principal._` +
          multiAccountFooter;
        break;
      }

      // ----------------------------------------------------
      // OPCIÓN 10: Club Fideliza
      // ----------------------------------------------------
      case '10': {
        const shortCode = profileDoc?.fidelizacionConfig?.merchantCode || computeShortMerchantCode(userId, profileId);
        const fidelizaEnabled = Boolean(profileDoc?.fidelizacionEnabled || profileDoc?.fidelizacionConfig?.enabled);
        const clubUrl = `https://fideliza.socialpilot.cl/${shortCode}`;
        const cajaUrl = `https://fideliza.socialpilot.cl/caja`;
        replyText =
          `🎁 *SocialPilot Fideliza — ${businessName}*\n\n` +
          `Estado: ${fidelizaEnabled ? '✅ *Club activo*' : '⏸️ *Club pausado*'}\n` +
          `🏷️ Código de comercio: *${shortCode}*\n` +
          `🔗 Enlace para tus clientes:\n${clubUrl}\n` +
          `🖥️ Terminal de Caja (cajeros):\n${cajaUrl}\n\n` +
          `_Escribe *0* para volver al menú principal._` +
          multiAccountFooter;
        break;
      }

      // ----------------------------------------------------
      // MENÚ INTERNO DE SOCIALPILOT MARKETING
      // ----------------------------------------------------
      case 'menu_marketing': {
        await chatDocRef.set({ menuStage: 'marketing' }, { merge: true });
        const switchOptionText = hasMultipleAccounts ? `8️⃣ *Cambiar de cuenta / negocio*\n` : '';
        const backServicesText = enabledServices.length > 1 ? `0️⃣ *Volver a mis servicios*\n` : '';
        replyText =
          `🚀 *SocialPilot Marketing — ${businessName}*\n\n` +
          `¿Qué necesitas gestionar en tus redes hoy? Responde con un número:\n\n` +
          `1️⃣ *Próximos posts agendados*\n` +
          `2️⃣ *Posts ya publicados (historial)*\n` +
          `3️⃣ *Radar de nicho y tendencias*\n` +
          `4️⃣ *Crear post puntual (AHORA o en cola)*\n` +
          `5️⃣ *Planificar estrategia (2 semanas) 🗓️*\n` +
          `6️⃣ *Aprobar posts pendientes*\n` +
          `7️⃣ *Ver cuota y estadísticas*\n` +
          switchOptionText +
          backServicesText +
          `\n_Escribe el número de la opción que prefieras._` +
          multiAccountFooter;
        break;
      }

      // ----------------------------------------------------
      // OPCIÓN 0 / DEFAULT: Menú Principal (1° Cuentas si >1, 2° Servicios si >1, 3° Menú directo)
      // ----------------------------------------------------
      default: {
        // Nivel 1: Si tiene más de 1 cuenta vinculada, listar primero las cuentas
        if (hasMultipleAccounts) {
          await chatDocRef.set({ menuStage: 'accounts' }, { merge: true });
          const numEmojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣'];
          const accountsLines = matchedAccounts
            .map((acc, idx) => `${numEmojis[idx] || `${idx + 1}.`} *${acc.businessName}* (${acc.rubro})`)
            .join('\n');
          replyText =
            `👋 *¡Hola ${pushName}! Te damos la bienvenida a SocialPilot by Santisoft.*\n\n` +
            `Tienes *${matchedAccounts.length} negocios* vinculados a este número. ¿Con cuál quieres trabajar hoy?\n\n` +
            `${accountsLines}\n\n` +
            `_Responde con el número del negocio para ver sus servicios._\n\n` +
            `🛡️ _Tip de seguridad: Guarda este número (+56 9 6590 9543) como *SocialPilot Agentes* en tus contactos._`;
          break;
        }

        // Nivel 2: Si tiene 1 solo servicio contratado, ir directo al menú/vista de ese servicio
        if (enabledServices.length === 1) {
          const onlyService = enabledServices[0];
          if (onlyService === 'qr') {
            const menuUrl = `https://menu.socialpilot.cl/${userId}___${profileId}`;
            const menuEnabled = Boolean(profileDoc?.menuDigitalEnabled);
            replyText =
              `🍽️ *SocialPilot Carta Digital QR — ${businessName}*\n\n` +
              `Estado: ${menuEnabled ? '✅ *Activa y en línea*' : '⏸️ *Pausada*'}\n` +
              `🔗 Enlace público de tu carta:\n${menuUrl}\n\n` +
              `Puedes compartir este enlace por WhatsApp o imprimir tu código QR desde el panel.` +
              multiAccountFooter;
            break;
          }
          if (onlyService === 'fideliza') {
            const shortCode = profileDoc?.fidelizacionConfig?.merchantCode || computeShortMerchantCode(userId, profileId);
            const fidelizaEnabled = Boolean(profileDoc?.fidelizacionEnabled || profileDoc?.fidelizacionConfig?.enabled);
            replyText =
              `🎁 *SocialPilot Fideliza — ${businessName}*\n\n` +
              `Estado: ${fidelizaEnabled ? '✅ *Club activo*' : '⏸️ *Club pausado*'}\n` +
              `🏷️ Código de comercio: *${shortCode}*\n` +
              `🔗 Enlace para tus clientes:\nhttps://fideliza.socialpilot.cl/${shortCode}\n` +
              `🖥️ Terminal de Caja:\nhttps://fideliza.socialpilot.cl/caja` +
              multiAccountFooter;
            break;
          }

          // Solo Marketing -> menú directo de Marketing
          await chatDocRef.set({ menuStage: 'marketing' }, { merge: true });
          const switchOptionText = hasMultipleAccounts ? `8️⃣ *Cambiar de cuenta / negocio*\n` : '';
          replyText =
            `👋 *¡Hola ${pushName}! Te damos la bienvenida a SocialPilot by Santisoft.*\n` +
            `Gestionando: *${businessName}* (${rubro})\n\n` +
            `¿Qué necesitas gestionar hoy? Responde con un número:\n\n` +
            `1️⃣ *Próximos posts agendados*\n` +
            `2️⃣ *Posts ya publicados (historial)*\n` +
            `3️⃣ *Radar de nicho y tendencias*\n` +
            `4️⃣ *Crear post puntual (AHORA o en cola)*\n` +
            `5️⃣ *Planificar estrategia (2 semanas) 🗓️*\n` +
            `6️⃣ *Aprobar posts pendientes*\n` +
            `7️⃣ *Ver cuota y estadísticas*\n` +
            switchOptionText +
            `\n_Escribe el número de la opción que prefieras._\n\n` +
            `🛡️ _Tip de seguridad: Guarda este número (+56 9 6590 9543) como *SocialPilot Agentes* en tus contactos para asegurar tus alertas y evitar bloqueos._` +
            multiAccountFooter;
          break;
        }

        // Si tiene 2 o 3 servicios contratados -> mostrar primero selector de servicios
        await chatDocRef.set(
          { menuStage: 'services', serviceChoices: enabledServices },
          { merge: true }
        );
        const numberEmojis = ['1️⃣', '2️⃣', '3️⃣'];
        const serviceLabels: Record<'marketing' | 'qr' | 'fideliza', string> = {
          marketing: '*SocialPilot* (Redes Sociales y Contenido)',
          qr: '*Carta Digital QR* (Menú interactivo)',
          fideliza: '*Club Fideliza* (Puntos, sellos y caja)',
        };
        const servicesLines = enabledServices
          .map((svc, idx) => `${numberEmojis[idx] || `${idx + 1}.`} ${serviceLabels[svc]}`)
          .join('\n');
        const switchOptionText = hasMultipleAccounts ? `\n8️⃣ *Cambiar de cuenta / negocio*` : '';

        replyText =
          `👋 *¡Hola ${pushName}! Te damos la bienvenida a SocialPilot by Santisoft.*\n` +
          `Gestionando: *${businessName}* (${rubro})\n\n` +
          `¿Qué servicio quieres gestionar hoy? Responde con un número:\n\n` +
          `${servicesLines}${switchOptionText}\n\n` +
          `_Escribe el número del servicio que deseas abrir._\n\n` +
          `🛡️ _Tip de seguridad: Guarda este número (+56 9 6590 9543) como *SocialPilot Agentes* en tus contactos._` +
          multiAccountFooter;
        break;
      }
    }

    return NextResponse.json({
      success: true,
      replyText,
      businessName,
      userPlan,
      actionExecuted: action,
      hasMultipleAccounts,
    });
  } catch (error: any) {
    console.error('Error procesando bot-action de WhatsApp:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Error interno del servidor',
        replyText: 'Ocurrió un pequeño inconveniente al procesar tu solicitud. Por favor intenta nuevamente en unos momentos.',
      },
      { status: 200 }
    );
  }
}
