# notion-payment-db-ical

Notion の還元系カレンダー DB を iCal にして Google カレンダーなどで見られるようにする Cloudflare Workers。


## セットアップ

.dev.vars.example を .dev.vars としてコピーしてキーを設定する。

```txt
cp .dev.vars.example .dev.vars
npm install
npm run dev
```

## 型定義の生成

`cloudflare.config.ts` から Worker の型定義（`.cloudflare/types/index.d.ts`）を生成する。`npm run dev` と `npm run build` でも生成される。

```txt
npm run cf-typegen
```

## License

MIT License
