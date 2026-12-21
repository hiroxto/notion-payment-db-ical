import { describe, expect, test } from "vitest";
import app from "./index.ts";

// mocks/notion/environment.jsonのMockoonを先に起動しておく
const env = {
  NOTION_AUTH: "test-notion-token",
  AUTH_KEY: "test-auth-key",
  NOTION_BASE_URL: "http://127.0.0.1:3001",
};

// Mockoonは、ヘッダーと検索条件（Statusが開始前・期間内、Dateの昇順）が想定どおりのリクエストにだけ200で応答する
const normalDataSourceId = "11111111-1111-4111-8111-111111111111";

type ICalEvent = Record<string, string>;

// iCalの折り返し行を戻し、VEVENTごとに「プロパティ名（パラメーターを含む）: 値」の形にする
const parseEvents = (ics: string): ICalEvent[] => {
  const unfolded = ics.replace(/\r\n[ \t]/g, "");
  return unfolded
    .split("BEGIN:VEVENT\r\n")
    .slice(1)
    .map(block => {
      const lines = block
        .split("END:VEVENT")[0]
        .split("\r\n")
        .filter(line => line !== "");
      return Object.fromEntries(
        lines.map(line => {
          const separator = line.indexOf(":");
          return [line.slice(0, separator), line.slice(separator + 1)];
        }),
      );
    });
};

const requestCalendar = () => app.request(`/${normalDataSourceId}/ical?sk=${env.AUTH_KEY}`, {}, env);

describe("GET /:data_source_id/ical", () => {
  test("Notionが返した開始前・期間内のキャンペーンを、同じ順にiCalの終日イベントとして返す", async () => {
    const response = await requestCalendar();

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("text/calendar; charset=utf-8");
    const events = parseEvents(await response.text());
    expect(events.map(event => event.UID)).toEqual([
      "22222222-2222-4222-8222-222222222201",
      "22222222-2222-4222-8222-222222222202",
    ]);
  });

  test("終了日があるキャンペーンは、終了日の翌日をDTENDにする", async () => {
    const response = await requestCalendar();

    const [event] = parseEvents(await response.text());
    expect(event["DTSTART;VALUE=DATE"]).toBe("20261201");
    // 終了日の2026-12-31を含めるため、DTENDは年をまたいだ翌日になる
    expect(event["DTEND;VALUE=DATE"]).toBe("20270101");
    // タイトルは複数のリッチテキストを連結し、説明の後ろにNotionのページURLを付ける
    expect(event.SUMMARY).toBe("コンビニで最大10%還元");
    expect(event.DESCRIPTION).toBe(
      "上限は期間中1\\,000円相当\\nhttps://www.notion.so/10-22222222222242228222222222222201",
    );
    expect(event.TRANSP).toBe("TRANSPARENT");
  });

  test("終了日がないキャンペーンは、DTENDを出力しない", async () => {
    const response = await requestCalendar();

    const [, event] = parseEvents(await response.text());
    expect(event["DTSTART;VALUE=DATE"]).toBe("20270115");
    expect(event).not.toHaveProperty("DTEND;VALUE=DATE");
    expect(event).not.toHaveProperty("DTEND");
    expect(event.SUMMARY).toBe("ドラッグストアのポイント5倍デー");
    // 説明が空でも、改行の後にNotionのページURLを付ける
    expect(event.DESCRIPTION).toBe("\\nhttps://www.notion.so/5-22222222222242228222222222222202");
    expect(event.TRANSP).toBe("TRANSPARENT");
  });
});
