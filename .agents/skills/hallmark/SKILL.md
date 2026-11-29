---
name: hallmark
description: Anti-slop design system and complete 50-theme catalog based on Nutlope/hallmark (usehallmark.com). Eliminates generic AI-generated landing page aesthetics in favor of distinct, job-driven craftsmanship across 4 design genres.
---

# Hallmark: Anti-Slop Design System & Global Theme Catalog

Source: [usehallmark.com](https://www.usehallmark.com/) | [github.com/Nutlope/hallmark](https://github.com/Nutlope/hallmark)

This skill provides the complete specifications, anti-slop technical rules, and the full catalog of **50 design themes** across **4 genres** to guide UI and landing page architecture for any web application or site.

---

## 1. The Floor (Reglas Técnicas No Negociables)

1. **Variables de Tema Tokenizadas en `:root`**:
   Todo sitio debe definir variables semánticas cohesivas (`--color-paper`, `--color-ink`, `--color-muted`, `--color-accent`, `--radius`, etc.) en lugar de códigos hexadecimales arbitrarios y dispersos.
2. **Prohibido `transition: all`**:
   Las transiciones globales degradan el rendimiento y provocan saltos visuales incómodos en layouts dinámicos. Usa siempre transiciones a propiedades explícitas (`transition-colors`, `transition-[border-color,box-shadow]` o `transition: color 150ms ease, background-color 150ms ease`).
3. **Usar `overflow-x: clip` en el Wrapper**:
   Reemplaza `overflow: hidden` en el body o root por `overflow-x: clip`. Evita barras de desplazamiento horizontales en móviles sin romper `position: sticky`.
4. **Eliminar los Clichés de "AI Slop" (Sitios Genéricos de IA)**:
   - **Cero etiquetas con puntos repetitivos**: Dejar de colocar `uppercase tracking-wider` con puntos en el medio (`·`) arriba de cada título.
   - **Cero gradientes de texto violeta-a-rosa con brillo de neón**.
   - **Cero cajas idénticas con emojis flotantes en cuadrados redondeados**.
   - **Cero tarjetas dentro de tarjetas dentro de tarjetas**: Máximo 1 nivel de elevación superficial.
   - **Cero `rounded-3xl` uniforme en todos los elementos**: Aplicar radios de borde intencionales según el género del diseño.

---

## 2. Los 4 Géneros de Diseño de Hallmark

1. **Modern Minimal (12 temas)**: Plataformas B2B, SaaS, APIs, dashboards, fintech y productividad. Héroes de 2 columnas, líneas delgadas (2px a 8px), paneles estilo tecla/control, fondos claros u oscuros limpios y voz declarativa.
2. **Editorial (20 temas)**: Estudios creativos, agencias, marcas con historia, publicaciones, gastronomía y artesanía. Composiciones asimétricas, líneas divisorias de 1px (sin cajas flotantes), tipografía literaria imponente y acentos en cursiva.
3. **Atmospheric (9 temas)**: Estudios creativos multimedia, gastronomía nocturna, herramientas inmersivas y sensoriales. Fondos texturados o con gradientes radiales tenues, barras flotantes con desenfoque de fondo y tarjetas diferenciadas por brillo (`paper-1`, `paper-2`) en lugar de bordes marcados.
4. **Playful (9 temas)**: Comercio minorista, fidelización, apps de hábitos, gastronomía casual y proyectos comunitarios. Bordes redondeados suaves (12px a 24px), sombras duras con desplazamiento (offset shadows), botones táctiles en 3D con efecto de pulsación y acentos vibrantes.

---

## 3. Catálogo Completo de los 50 Temas (Especificaciones)

### Género A: Modern Minimal (12 Temas)

| Slug | Nombre | Papel / Fondo | Tinta / Acento | Tipografía (Display + Body + Mono) | Industria / Caso de Uso | Ejemplo en usehallmark.com |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `coral` | **Coral** | Gris cálido / papel algodón (`oklch(97% 0.008 55)`) | Tinta carbón + Acento **Coral cálido** (`hue 30`) | `General Sans` + `General Sans` + `Geist Mono` | SaaS B2B, facturación, workflows de equipo, onboarding humano | *Tilly* (plataforma de facturación) |
| `cobalt` | **Cobalt** | Blanco frío tenue (`oklch(98.6% 0.005 250)`) | Azul grisáceo + Acento **Azul Cobalto Eléctrico** (`hue 258`) | `Familjen Grotesk` + `IBM Plex Sans` + `JetBrains Mono` | APIs, webhooks, plataformas de desarrolladores, infraestructura | *Relay* (infraestructura webhooks) / *Rowan* (diff DB) |
| `dusk` | **Dusk** | Pizarra oscura (`oklch(17.5% 0.014 268)`) | Tinta humo + Acentos **Periwinkle + Chabacano** | `Wix Madefor Display` + `Wix Madefor Text` | Finanzas, tesorería, conciliación bancaria nocturna, automatización | *Closewise* (conciliación contable) |
| `console` | **Console** | Grafito oscuro de 3 pasos (`oklch(17% 0.008 250)`) | Gris neutro + Acentos **Ámbar + Azul Frío** | `Host Grotesk` + `Atkinson Hyperlegible Mono` | Monitoreo, auditoría de eventos, telemetría técnica, consolas | Sistemas de telemetría y logs |
| `furrow` | **Furrow** | Papel manila cálido (`oklch(96% 0.02 85)`) | Tinta tierra + Acentos **Mandarina + Verde Pasto** | `Red Hat Display 600` + `Red Hat Text` + `Red Hat Mono` | Operaciones de campo, registros locales, logística, compliance | Mapas de operaciones y control local |
| `dose` | **Dose** | Papel matutino con tinte verde suave (`oklch(97.6% 0.011 88)`) | Tinta bosque + Acento **Verde Farmacia** | `Schibsted Grotesk` + `Instrument Sans` + `DM Mono` | Salud, agendas, recordatorios, aplicaciones de bienestar | Agendas médicas y recordatorios |
| `terrazzo` | **Terrazzo** | Papel hueso (`oklch(96% 0.012 82)`) con tarjetas blancas | Carbón + Acento **Óxido / Terracota** (`hue 38`) | `Syne` (ancho) + `Onest` + `JetBrains Mono` | Catálogos de productos, librerías de componentes, showrooms | Showrooms de diseño y materiales |
| `wayfind` | **Wayfind** | Gris frío con bordes 2px (`oklch(95.5% 0.006 250)`) | Tinta negra + Acentos **Cobalto + Ámbar** | `Chivo Mono` (en toda la jerarquía) | Horarios, tablas de salidas/llegadas, logística, reservas | Horarios de transporte y bookings |
| `vantage` | **Vantage** | Azul-negro profundo (`oklch(13.5% 0.012 235)`) | Tinta fría + Acento **Verde Lima Eléctrico** (`hue 126`) | `Geologica` + líneas de retícula | Escaneo espacial, sensores 3D, mapas geoespaciales, drones | Cámaras de inspección y modelos 3D |
| `blueprint` | **Blueprint** | Lámina azul Prusia (`oklch(35% 0.105 256)`) | Líneas blancas estilo cianotipo | `Chakra Petch` + `IBM Plex Sans` | Arquitectura, ingeniería civil, planos CAD, construcción | Planos y maquetas técnicas |
| `rim` | **Rim** | Negro cálido puro (`oklch(9% 0.008 75)`) | Gris plata + Acentos **Naranja + Azul Cielo** | `Switzer` + `Geist Mono` | Telemetría satelital, misiones espaciales, hardware físico | Monitoreo aeroespacial y hardware |
| `ultraviolet` | **Ultraviolet** | Lavanda pálido o noche violeta (`oklch(95% 0.02 300)`) | Tinta violeta + Acento **Violeta Neón Saturado** (`hue 290`) | `Outfit` (minúsculas) + `Onest` | Streaming de música, herramientas para creadores, playlists | Plataformas de audio y creadores |

---

### Género B: Editorial (20 Temas)

| Slug | Nombre | Papel / Fondo | Tinta / Acento | Tipografía (Display + Body + Mono) | Industria / Caso de Uso | Ejemplo en usehallmark.com |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `studio` | **Studio** | Blanco prueba de taller con retícula de puntos (`oklch(97.2% 0.006 215)`) | Tinta negra con marcas de corte + **Naranja Cadmio** (`hue 50`) | `Hedvig Letters Serif` + `Geist` + `Sofia Sans Extra Condensed` | Estudios de diseño, agencias de branding, portafolios de arte | *Field Office* (estudio de identidad nórdico) |
| `atelier` | **Atelier** | Papel calizo lavado (`oklch(94.5% 0.015 76)`) | Tierra de sombra oscura + **Pizarra Azulada** | `Sentient` (serif ligero) + `Hanken Grotesk` | Hotelería boutique, gastronomía de autor, perfumería, artesanía | *Maison Orla* (taller de fragancias) |
| `editorial` | **Editorial** | Papel sin estucar blanco cálido (`oklch(97% 0.007 86)`) | Tinta negra + líneas 1px + **Verde Imprenta** (`hue 152`) | `Bricolage Grotesque 800` (condensada) + `Source Serif 4` | Revistas, artículos largos, dirección de arte, reportajes | Revistas y ensayos visuales |
| `grid` | **Grid** | Papel afiche blanco puro (`oklch(97.5% 0.005 90)`) | Campos planos de **Azul Ultramar + Rojo Suizo** | `Radio Canada Big 700` + `Radio Canada` | Sistemas de identidad, índices modulares, directorios | Directorios de tipografía y afiches |
| `riso` | **Riso** | Crema sin estucar (`oklch(97% 0.011 90)`) sin tinta negra | Tambor **Azul Medio** + Tambor **Rosa Flúor** (`hue 356`) | `Cabinet Grotesk 800` + `Literata` | Talleres de risografía, zines, marketing independiente | *Off Register* (estudio de impresión risográfica) |
| `ink` | **Ink** | Blanco nítido puro (`oklch(99.5% 0.003 100)`) | Negro puro sin matiz + Píldoras de estado en **Teal** (`hue 188`) | `Epilogue` + `IBM Plex Mono` | Catálogos institucionales, eventos, membresías, clubes cívicos | Índices y archivos culturales |
| `garden` | **Garden** | Papel avena cálido (`oklch(95.8% 0.015 90)`) | Tinta verde bosque profundo + Acento **Verde Hoja** (`hue 140`) | `Vollkorn 600` + `Hanken Grotesk` | Restaurantes *farm-to-table*, botánica, té de origen, conservas | Huertos orgánicos y botánica |
| `solstice` | **Solstice** | Crema tostado (`oklch(94% 0.03 80)`) | Pardo cálido + Líneas oro + Acento **Bermellón** (`hue 24`) | `Yeseva One` + `Archivo` | Bodegas de vino, sidrerías, alimentos de estación | Viñedos y sidras artesanales |
| `loom` | **Loom** | Papel tela crudo (`oklch(95.5% 0.014 85)`) | Tinta carbón + Acento **Índigo Profundo** (`hue 267`) | `Libre Caslon Display` + `Hanken Grotesk` + `DM Mono` | Tejidos artesanales, diseño de interiores, muebles de autor | Talleres textiles y cerámica |
| `vellum` | **Vellum** | Pergamino con fibras visibles (`oklch(94% 0.024 82)`) | Lavado pardo + Acento **Azul Ultramar** (`hue 268`) | `Grenze Gotisch` + `Hanken Grotesk` | Tostadurías de café, panaderías de masa madre, vinotecas | Cafeterías de especialidad y panaderías |
| `hedgerow` | **Hedgerow** | Verde follaje nocturno (`oklch(24% 0.052 158)`) | Tinta crema + Acento **Chartreuse** (`hue 118`) | `Prata` + `Manrope` | Destilerías, cervecerías artesanales, guías de campo | Destilerías y ginebras botánicas |
| `almanac` | **Almanac** | Pizarra fresca (`oklch(84% 0.012 245)`) | Tinta carbón + Acento **Magenta de Gráfico** (`hue 350`) | `Hanken Grotesk` + `Newsreader` | Guías de referencia, tablas de mareas, datos censales | Tablas astronómicas y almanaques |
| `newsprint` | **Newsprint** | Papel de periódico pálido (`oklch(94% 0.011 92)`) | Tinta rotativa + Acento **Ladrillo Seco** (`hue 32`) | `Zilla Slab` + `Spectral` + `Libre Franklin` | Publicaciones locales, periódicos comunitarios, newsletters | Boletines editoriales y despachos |
| `broadside` | **Broadside** | Papel manila fuerte (`oklch(92% 0.028 88)`) | Tinta negra densa + Acento **Bermellón** (`hue 33`) | `Six Caps` + `Bevan` + `Archivo Narrow` | Mercados, ferias, avisos públicos, boletos de eventos | Carteles de festivales y ferias |
| `brutal` | **Brutal** | Blanco crudo con líneas negras de 3px (`oklch(97.5% 0.006 95)`) | Negro plano + Acento **Amarillo Ácido** (`hue 105`) | `Libre Franklin 900` | Agencias de choque, lanzamientos de moda urbana, drop cultural | Portafolios de diseño experimental |
| `carnival` | **Carnival** | Papel teñido cálido (`oklch(92% 0.045 50)`) con sombras de 4px | **Mostaza + Sangre de Toro** (opción: cereza neón) | `Big Shoulders Display 800` + `Golos Text` | Locales de comida rápida con onda, espectáculos, diners | *Diner* de comida rápida y espectáculos |
| `formwork` | **Formwork** | Gris concreto cálido (`oklch(74% 0.008 80)`) con sombras duras | Tinta carbón + Acento **Naranja de Seguridad** (`hue 38`) | `Oswald` + `Archivo` | Maestranzas, contratistas, herrería, herramientas industriales | Empresas de montaje y talleres |
| `manifesto` | **Manifesto** | Negro cálido de trinchera (`oklch(13% 0.01 60)`) | Blanco tiza + Acento **Rojo de Combate** (`hue 28`) | `Anton` en mayúsculas + `Public Sans` | Campañas de impacto directo, lanzamientos contundentes | Declaraciones de marca y lanzamientos |
| `specimen` | **Specimen** | Avena fino (`oklch(96.5% 0.016 82)`) | Tinta negra grabada + Acento **Azul Tinta** (`hue 262`) | `Bodoni Moda` (hairline) + `Geist` | Fundiciones tipográficas, imprentas de lujo, libros de arte | Muestrarios tipográficos de lujo |
| `sport` | **Sport** | Concreto fresco (`oklch(98% 0.005 250)`) | Gris deportivo + Acento **Amarillo Volt** (`hue 120`) | `Saira Condensed` + `Albert Sans` | Clubes de running, entrenamiento funcional, ligas locales | Tablas de clasificación y clubes de atletismo |

---

### Género C: Atmospheric (9 Temas)

| Slug | Nombre | Papel / Fondo | Tinta / Acento | Tipografía (Display + Body + Mono) | Industria / Caso de Uso | Ejemplo en usehallmark.com |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `bloom` | **Bloom** | Papel blanco cálido con retícula viva de cronograma (`oklch(97% 0.015 72)`) | Sombra parda + Doble resplandor en **Terracota** (`hue 36`) | `Ranade` (grotesk) + `Gambarino` (serif elegante) | Estudios de contenido, generadores creativos, suites multimedia | *Driftsong* (estudio de música con IA) |
| `spore` | **Spore** | Negro borra de café (`oklch(15% 0.02 60)`) | Pergamino cálido + Acento **Rosa Ostra Tenue** (`hue 30`) | `Young Serif` + `Instrument Sans` | Bares de vino natural, restobares de noche, coctelería | *Night Cellar* (vinoteca y bar de tapas) |
| `kiln` | **Kiln** | Ceniza oscura casi negra (`oklch(13% 0.015 40)`) | Crema de arcilla + Gradiente de brasa a **Ámbar** (`hue 45`) | `Boska` (serif de alto contraste) + `Geist` | Cerámica al fuego, hornos de leña, forjas artesanales | *Wheel House* (escuela de alfarería) |
| `refract` | **Refract** | Yeso blanco soleado con cáusticas de agua (`oklch(98.2% 0.006 95)`) | Tinta agua marina + Acento **Azul Piscina** (`hue 234`) | `Funnel Display` + `Funnel Sans` | Spas, aguas termales, hotelería de descanso, bienestar | Hoteles de descanso y spas |
| `ribbon` | **Ribbon** | Crema cálido o noche azulada (`oklch(98.2% 0.008 82)`) | Deslizadores mecánicos + Acento **Verde Azulado** (`hue 190`) | `Instrument Sans` + `Figtree` | Apps de concentración, audiolibros, suscripciones de calma | Reproductores de audio y meditación |
| `midnight` | **Midnight** | Azul noche cerrado (`oklch(14% 0.048 264)`) | Azul humo + Acento **Azul Celeste Glaciar** (`hue 230`) | `Mona Sans` expandida | Clubes de jazz nocturnos, edición de video cinematográfico | *The Low Room* (club de jazz en Glasgow) |
| `lumen` | **Lumen** | Violeta oscuro profundo (`oklch(12.5% 0.027 290)`) | Tinta mística + Acentos **Latón Fundido + Rosa** | `Instrument Serif` + `Geist` | Plataformas de agentes, interfaces de modelos, orquestadores | Plataformas de IA y computación avanzada |
| `darkroom` | **Darkroom** | Negro cuarto oscuro fotográfico (`oklch(12.5% 0.008 55)`) | Tinta carbón + Acento **Rojo / Ámbar de Luz de Seguridad** | `Sofia Sans Extra Condensed` + `Barlow` | Laboratorios fotográficos, revelado analógico, galerías | Archivos fotográficos y revelado |
| `terminal` | **Terminal** | Pantalla fósforo monocromática | Letras verdes o ámbar donde las fotos se crean con ASCII | Fuentes monoespaciadas puras | Herramientas de línea de comandos (CLI), hackerspaces | Utilidades de terminal y servidores |

---

### Género D: Playful (9 Temas)

| Slug | Nombre | Papel / Fondo | Tinta / Acento | Tipografía (Display + Body + Mono) | Industria / Caso de Uso | Ejemplo en usehallmark.com |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `hum` | **Hum** | Cartulina textura pera-crema (`oklch(97% 0.012 95)`) | Azul-negro + Acentos **Amarillo Pera + Cobalto + Menta** | `Chillax` redondeada en toda la interfaz | Tarjetas de sellos, hábitos diarios, clubes de fidelidad, rachas | *Sprout* (app de lectura con racha y jardín) |
| `sticker` | **Sticker** | Papel blanco roto cálido (`oklch(95.7% 0.013 82)`) | Sombras duras de 5px + Acentos **Rosa Flúor (`hue 2`) + Lima** | `Bowlby One SC` + `Sofia Sans` | Stickers de mostrador, retail urbano, packaging de productos | *Pip and Pocket* (packs de stickers con barra de envío) |
| `halftone` | **Halftone** | Cartón mantequilla con tramas de semitono (`oklch(96.2% 0.032 94)`) | Pardo oscuro + Líneas 3px + Acento **Bermellón** (`hue 33`) | `Ultra` (slab-serif pesada) + `Chivo` | Rotiserías retro, cafeterías vintage, envoltorios de sándwiches | Hamburgueserías clásicas y packaging |
| `squeeze` | **Squeeze** | Verde bosque saturado vibrante (`oklch(41% 0.12 154)`) | Blanco cálido + Baldosas en **Durazno Jugoso** (`hue 56`) | `Gabarito 800` + `Manrope` | Fruterías, barras de jugos, smoothies, panaderías frescas | Barras de ensaladas y jugos naturales |
| `overprint` | **Overprint** | Periódico gris con doble pasada de tinta (`oklch(91.5% 0.014 92)`) | Pasada **Teal** + Pasada **Naranja** que sobreimprimen en musgo | `Anybody` (mayúsculas) + `Archivo` | Tocatas en vivo, bares underground, entradas de recitales | Eventos de música en vivo y bares |
| `pasteup` | **Paste-up** | Cartón kraft crudo (`oklch(73% 0.068 70)`) | Tinta carbón + Acento **Amarillo Flúor Fotocopia** (`hue 112`) | `League Gothic` + `Newsreader` | Mercados libres, zines de autor, colectivos culturales | Ferias independientes y autopublicación |
| `werkstatt` | **Werkstatt** | Masilla cálida con recuadros Bauhaus de 3px (`oklch(84% 0.024 82)`) | Primarios puros: **Azul Ultramar + Bermellón + Amarillo** | `Jost 700` + `Karla` | Escuelas de oficio, carpintería, academias de diseño práctico | Talleres de ebanistería y academias |
| `arcade` | **Arcade** | Tubo CRT berenjena oscuro (`oklch(14% 0.04 312)`) | Tinta fósforo + Acentos **Brasa + Lima Ácido** | `Bungee` + `Chivo` + `Silkscreen` (pixel) | Salones de juegos retro, recompensas gamificadas, tocatas | Puntuaciones de juegos y gamificación |
| `piste` | **Piste** | Nieve brillante limpia (`oklch(98.5% 0.005 260)`) | Tinta negra + Acento **Azul Cobalto de Pista** (`hue 265`) | `Barlow Condensed 800` + `Barlow` | Pases de esquí, clubes al aire libre, refugios de montaña | Pases deportivos y expediciones |

---

## 4. Guía Rápida de Decisión por Tipo de Proyecto

| Si estás construyendo... | Revisa primero estos temas: | Por qué: |
| :--- | :--- | :--- |
| **SaaS B2B, Facturación o Dashboard** | `coral`, `cobalt`, `dusk` | Papel descansado, tablas de datos legibles, números monoespaciados limpios y confianza. |
| **Agencia de Marketing, Estudio de Contenido o Creadores** | `bloom`, `studio`, `editorial`, `riso` | Grillas de trabajo activas, colores vivos sin caer en neón barato y tipografía literaria. |
| **Restaurante, Restobar, Pizzería o Coctelería de Noche** | `spore`, `kiln`, `carnival` (modo diner) | Fondos negros tipo borra de café, luz cálida tenue y tipografías que abren el apetito sin encandilar. |
| **Cafetería de Especialidad, Pastelería o Brunch de Día** | `atelier`, `vellum`, `garden` | Texturas de lino y pergamino, serifas artesanales y estética de producto recién horneado. |
| **Comercio Minorista, Retail, Tiendas de Ropa o Merch** | `sticker`, `terrazzo`, `broadside` | Sombras duras de producto físico, sellos de descuento y catálogos con presencia. |
| **Tarjetas de Fidelización, Puntos, Hábitos o Rachas** | `hum`, `arcade`, `halftone` | Botones de rebote físico, sensación de cartón con timbres y colores de meta lograda. |
| **Salud, Clínicas, Psicología, Cuidado y Bienestar** | `dose`, `refract`, `ribbon` | Tonalidades de agua limpia, verdes botica suaves y calma sin aspecto de hospital frío. |
| **Plataformas de IA, Automatizaciones, APIs o Agentes** | `lumen`, `midnight`, `vantage`, `cobalt` | Interfaces nocturnas elegantes con tipografías serif + monospace de alta gama técnica. |
