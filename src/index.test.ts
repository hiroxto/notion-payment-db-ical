import { afterEach, describe, expect, test, vi } from "vitest";
import app from "./index.ts";
import { parseICal } from "./test-utils/ical.ts";

// mocks/notion/environment.jsonのMockoonを先に起動しておく
const env = {
  NOTION_AUTH: "test-notion-token",
  AUTH_KEY: "test-auth-key",
  NOTION_BASE_URL: "http://127.0.0.1:3001",
};

// Mockoonは、ヘッダーと検索条件（Statusが開始前・期間内、Dateの昇順）が想定どおりのリクエストにだけ200で応答する
const normalDataSourceId = "11111111-1111-4111-8111-111111111111";

const requestCalendar = (dataSourceId: string, query = `?sk=${env.AUTH_KEY}`) =>
  app.request(`/${dataSourceId}/ical${query}`, {}, env);

afterEach(() => {
  vi.restoreAllMocks();
});

describe("GET /:data_source_id/ical", () => {
  test("Notionが返したページのうちDateが空のページを除き、同じ順にiCalのイベントとして返す", async () => {
    const response = await requestCalendar(normalDataSourceId);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/calendar; charset=utf-8");
    const { events } = parseICal(await response.text());
    // モックは3件を返し、3件目の22222222-2222-4222-8222-222222222203はDateが空
    expect(events.map(event => event.UID)).toEqual([
      "22222222-2222-4222-8222-222222222201",
      "22222222-2222-4222-8222-222222222202",
    ]);
  });

  // データソースは正常に応答するものを使い、認証以外の条件はそろえる
  test.each([
    { case: "skがない", query: "" },
    { case: "skが一致しない", query: "?sk=wrong-auth-key" },
  ])("認証に失敗した（$case）ときは、Notionに問い合わせずに401を返す", async ({ query }) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const response = await requestCalendar(normalDataSourceId, query);

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("Unauthorized");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  // 認証キーの設定漏れで、だれでもカレンダーを取得できる状態にしない
  test.each([
    { case: "AUTH_KEYがなく、skもない", authKey: undefined, query: "" },
    { case: "AUTH_KEYが空文字列で、skも空文字列", authKey: "", query: "?sk=" },
  ])("AUTH_KEYが未設定のときは、skと一致しても認証を通さない（$case）", async ({ authKey, query }) => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const response = await app.request(`/${normalDataSourceId}/ical${query}`, {}, { ...env, AUTH_KEY: authKey });

    expect(response.status).toBe(401);
    expect(await response.text()).toBe("Unauthorized");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test.each([
    { case: "401 unauthorized", dataSourceId: "eeeeeeee-0000-4000-8000-000000000401" },
    { case: "404 object_not_found", dataSourceId: "eeeeeeee-0000-4000-8000-000000000404" },
    { case: "429 rate_limited", dataSourceId: "eeeeeeee-0000-4000-8000-000000000429" },
    { case: "500 internal_server_error", dataSourceId: "eeeeeeee-0000-4000-8000-000000000500" },
  ])("Notionがエラー（$case）を返したときは、500を返す", async ({ dataSourceId }) => {
    const response = await requestCalendar(dataSourceId);

    expect(response.status).toBe(500);
  });

  test.each([
    { case: "Campaign Nameプロパティがない", dataSourceId: "ffffffff-0000-4000-8000-000000000001" },
    { case: "Dateの数式が日付以外を返す", dataSourceId: "ffffffff-0000-4000-8000-000000000002" },
  ])("Notionのレスポンスの形式が想定と違う（$case）ときは、500を返す", async ({ dataSourceId }) => {
    const response = await requestCalendar(dataSourceId);

    expect(response.status).toBe(500);
  });
});
