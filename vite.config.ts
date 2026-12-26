import { defineConfig } from "vite";
import vinext from "vinext";
import { kvDataAdapter } from "@vinext/cloudflare/cache/kv-data-adapter";
import { cloudflare } from "@cloudflare/vite-plugin";

// `.env` holds deploy credentials (CLOUDFLARE_API_TOKEN). Keep them out of the Worker's variables.
process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV ??= "false";

export default defineConfig({
  plugins: [
    vinext({
      cache: {
        // Persistent cache for `cacheComponents` / ISR. Shares the CACHE KV namespace,
        // isolated by key prefix, instead of adding a second namespace.
        data: kvDataAdapter({ binding: "CACHE", appPrefix: "vinext:" }),
      },
    }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
});
