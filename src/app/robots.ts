import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/automatizacion-rrss/panel/",
          "/vendedores/",
          "/render/",
        ],
      },
    ],
    sitemap: "https://socialpilot.cl/sitemap.xml",
    host: "https://socialpilot.cl",
  };
}
