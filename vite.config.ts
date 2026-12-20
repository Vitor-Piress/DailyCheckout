import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig, loadEnv, type HtmlTagDescriptor, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";

function preconnectPlugin(mode: string): Plugin {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const origins = new Set<string>();

  for (const rawUrl of [env.VITE_API_URL, env.VITE_NEON_AUTH_URL]) {
    const trimmed = rawUrl?.trim();
    if (!trimmed) continue;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      // Ignore invalid or relative URLs.
    }
  }

  return {
    name: "dailycheckout-preconnect",
    transformIndexHtml(): HtmlTagDescriptor[] {
      const tags: HtmlTagDescriptor[] = [];
      for (const origin of origins) {
        tags.push({
          tag: "link",
          attrs: { rel: "preconnect", href: origin, crossorigin: "" },
          injectTo: "head",
        });
        tags.push({
          tag: "link",
          attrs: { rel: "dns-prefetch", href: origin },
          injectTo: "head",
        });
      }
      return tags;
    },
  };
}

function appVersionPlugin(): Plugin {
  const buildId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    name: "dailycheckout-app-version",
    config() {
      return {
        define: {
          __APP_BUILD_ID__: JSON.stringify(buildId),
        },
      };
    },
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "version.json",
        source: JSON.stringify({ buildId }),
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [
    react(),
    tailwindcss(),
    babel({ presets: [reactCompilerPreset()] }),
    preconnectPlugin(mode),
    appVersionPlugin(),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "react-vendor",
              test: /node_modules\/(react|react-dom|react-router|react-router-dom|scheduler)\//,
              priority: 20,
            },
            {
              name: "motion",
              test: /node_modules\/(motion|framer-motion)\//,
              priority: 15,
            },
            {
              name: "neon-auth",
              test: /node_modules\/(@neon\/auth|better-auth|@better-fetch|nanostores)\//,
              priority: 15,
            },
            {
              name: "query",
              test: /node_modules\/@tanstack\/react-query\//,
              priority: 15,
            },
            {
              name: "forms",
              test: /node_modules\/(react-hook-form|@hookform\/resolvers|zod)\//,
              priority: 15,
            },
            {
              name: "icons",
              test: /node_modules\/lucide-react\//,
              priority: 15,
            },
            {
              name: "charts",
              test: /node_modules\/(recharts|d3-|victory-vendor|decimal\.js-light)/,
              priority: 15,
            },
          ],
        },
      },
    },
  },
}));
