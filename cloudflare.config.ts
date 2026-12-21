import { bindings, defineConfig } from "cf/config";

import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "notion-payment-db-ical",
    compatibilityDate: "2026-11-03",
    entrypoint,
    workersDev: true,
    previewUrls: true,
    domains: ["notion-payment-db.hiroxto.net"],
    env: {
      ASSETS: bindings.assets(),
      // cf devは宣言したシークレットだけを.dev.varsから読み込む
      // cf deployはCloudflareに設定済みの値を引き継ぐため、Cloudflareに未設定のシークレットがあるとデプロイに失敗する
      NOTION_AUTH: bindings.secret(),
      AUTH_KEY: bindings.secret(),
      // テストではMockoonのURLに差し替える
      NOTION_BASE_URL: bindings.text("https://api.notion.com"),
    },
    observability: {
      enabled: true,
    },
  },
});
