import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/panel/",
          "/automatizacion-rrss/panel/",
          "/vendedores/",
          "/render/",
        ],
      },
    ],
    sitemap: "https://tenvika.cl/sitemap.xml",
    host: "https://tenvika.cl",
  };
}
