"use client";

export interface Testimonial {
  id: string;
  quote: string;
  name: string;
  business: string;
  location?: string;
  metric?: string;
  avatarUrl?: string;
  initials: string;
  verified?: boolean;
}

const TESTIMONIALS_DATA: Testimonial[] = [
  {
    id: "t1",
    quote: "Antes perdía 3 a 4 horas a la semana pensando qué publicar y diseñando. Ahora nuestros agentes preparan el contenido automáticamente y las publicaciones se ven mucho más profesionales.",
    name: "Valentina Riquelme",
    business: "Café & Pastelería Del Sol",
    location: "Santiago",
    metric: "Ahorro de ~4 hrs/semana",
    initials: "VR",
    verified: true,
  },
  {
    id: "t2",
    quote: "El módulo de Blog Automático es tremendo. En solo dos meses el sitio empezó a recibir visitas orgánicas y a posicionar palabras clave locales sin gastar un peso en anuncios.",
    name: "Marcelo Torres",
    business: "Consultora MT Growth",
    location: "Viña del Mar",
    metric: "+120% visitas orgánicas",
    initials: "MT",
    verified: true,
  },
  {
    id: "t3",
    quote: "No tengo perfil técnico y lo dejé configurado sola en 15 minutos. Ahora mis redes se mantienen activas de lunes a domingo con publicaciones constantes.",
    name: "Andrea Poblete",
    business: "Clínica Veterinaria San Patricio",
    location: "Concepción",
    metric: "100% publicaciones a tiempo",
    initials: "AP",
    verified: true,
  },
];

interface TestimonialsSectionProps {
  theme?: "coral" | "legacy";
}

export default function TestimonialsSection({ theme = "legacy" }: TestimonialsSectionProps) {
  if (theme === "coral") {
    return (
      <section id="clientes" className="border-b border-[#DFDAD0] bg-[#F6F4EF] py-20 lg:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#181715]">
              Resultados concretos en comercios como el tuyo.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-10 md:grid-cols-3">
            {TESTIMONIALS_DATA.map((t) => (
              <div
                key={t.id}
                className="flex flex-col justify-between border-t-2 border-[#181715] pt-6"
              >
                <div>
                  {t.metric && (
                    <div className="mb-4">
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#E04F26]">
                        {t.metric}
                      </span>
                    </div>
                  )}
                  <p className="text-base leading-relaxed text-[#181715]">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                </div>

                <div className="mt-6 flex items-center gap-3 pt-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DFDAD0] bg-[#ECE8E0] font-mono text-xs font-bold text-[#181715]">
                    {t.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.avatarUrl}
                        alt={t.name}
                        className="h-full w-full rounded-full object-cover"
                      />
                    ) : (
                      <span>{t.initials}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-sm font-bold text-[#181715]">
                      <span className="truncate">{t.name}</span>
                      {t.verified && (
                        <span
                          title="Cliente verificado"
                          className="text-xs font-bold text-[#1EA866]"
                        >
                          ✓
                        </span>
                      )}
                    </div>
                    <div className="truncate text-xs text-[#635E57]">
                      {t.business}{t.location ? `, ${t.location}` : ""}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="clientes">
      <div className="wrap">
        <div className="section-head center">
          <h2>Resultados concretos en comercios chilenos.</h2>
        </div>
        <div className="t-grid">
          {TESTIMONIALS_DATA.map((t) => (
            <div key={t.id} className="t-card">
              {t.metric && (
                <div className="inline-flex items-center gap-1.5 self-start px-2.5 py-1 rounded-full text-[11px] font-bold bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 mb-1">
                  <span>📈</span>
                  <span>{t.metric}</span>
                </div>
              )}
              <p className="t-quote">"{t.quote}"</p>
              <div className="t-who">
                <div className="t-avatar">
                  {t.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={t.avatarUrl}
                      alt={t.name}
                      className="w-full h-full object-cover rounded-full"
                    />
                  ) : (
                    <span>{t.initials}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="t-name flex items-center gap-1.5">
                    <span>{t.name}</span>
                    {t.verified && (
                      <span
                        title="Cliente verificado"
                        className="text-[12px] text-emerald-400 leading-none"
                      >
                        ✓
                      </span>
                    )}
                  </div>
                  <div className="t-biz">
                    {t.business} {t.location ? `· ${t.location}` : ""}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
