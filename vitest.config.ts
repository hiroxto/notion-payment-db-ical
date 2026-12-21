import { defineConfig } from "vitest/config";

// vite.config.tsのCloudflareプラグインを読み込まず、Node.js上でテストを実行する
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    env: {
      // 終日イベントの日付は実行環境のタイムゾーンで計算されるため、Workersと同じUTCにそろえる
      TZ: "UTC",
    },
  },
});
