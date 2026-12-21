import { Client } from "@notionhq/client";
import { Hono, type MiddlewareHandler } from "hono";
import { createCalendar } from "./calendar.ts";
import { queryPaymentPages } from "./notion.ts";

const app = new Hono<{ Bindings: Env }>();

const authMiddleware: MiddlewareHandler<{ Bindings: Env }> = async (c, next) => {
  const apiKey = c.req.query("sk");
  // skがないときとAUTH_KEYが未設定のときはどちらもundefinedで一致してしまうため、AUTH_KEYが空なら常に拒否する
  if (!c.env.AUTH_KEY || apiKey !== c.env.AUTH_KEY) {
    return c.text("Unauthorized", 401);
  }
  await next();
};

app.get("/:data_source_id/ical", authMiddleware, async c => {
  const notion = new Client({
    auth: c.env.NOTION_AUTH,
    baseUrl: c.env.NOTION_BASE_URL,
    notionVersion: "2025-09-03",
    fetch: (url, options) => fetch(url, options),
  });

  const pages = await queryPaymentPages(notion, c.req.param("data_source_id"));
  const calendar = createCalendar(pages);

  return new Response(calendar.toString(), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
    },
  });
});

app.all("/", async c => {
  return c.text("Not found", 404);
});

app.all("/*", async c => {
  return c.text("Not found", 404);
});

export default app;
