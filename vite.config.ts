import vinext from "vinext";
import { defineConfig, type ViteDevServer } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { sites } from "./build/sites-vite-plugin";
import { attachRealtimeProxy } from "./server/realtime-proxy.mjs";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";

// No modo dev o app roda dentro do Miniflare, que não herda as variáveis do terminal: só enxerga as
// declaradas aqui. Sem isso o proxy cai no padrão http://localhost:8080 e o painel acusa API indisponível.
const devProcessVars = Object.fromEntries(
  [
    "API_INTERNAL_URL",
    "API_REQUEST_TIMEOUT_SECONDS",
    "APP_ALLOWED_ORIGINS",
    "LOCAL_USER_EMAIL",
    "LOCAL_USER_NAME",
    "LOCAL_USER_ROLE",
    "PUBLIC_SERVICE_REQUESTS_API_KEY",
  ].flatMap((name) => {
    const value = process.env[name];
    return value ? [[name, value]] : [];
  }),
);

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  vars: devProcessVars,
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: "site-creator-d1",
          database_id: SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
        },
      ]
    : [],
  r2_buckets: r2
    ? [
        {
          binding: r2,
          bucket_name: "site-creator-r2",
        },
      ]
    : [],
};

export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      watch: {
        // O backend .NET (bin, obj, .vs) e os dados locais não fazem parte do front: vigiá-los dá erro
        // de arquivo bloqueado no Windows e recarrega a tela a cada compilação da API.
        ignored: [
          "**/backend/**",
          "**/.local/**",
          "**/.wrangler/**",
          "**/dist/**",
        ],
        ...(isCodexSeatbeltSandbox
          ? { useFsEvents: false, usePolling: true }
          : {}),
      },
    },
    plugins: [
      {
        name: "dontus-realtime",
        configureServer(server: ViteDevServer) {
          if (server.httpServer)
            attachRealtimeProxy(server.httpServer, { rejectUnknown: false });
        },
      },
      vinext(),
      sites(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        config: localBindingConfig,
      }),
    ],
  };
});
