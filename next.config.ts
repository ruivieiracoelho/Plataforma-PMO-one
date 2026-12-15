import type { NextConfig } from "next";

// Aplicação interna, totalmente dinâmica (dados por utilizador autenticado).
// Por isso não ativamos cacheComponents nem partialPrefetching.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
