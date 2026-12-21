import { describe, expect, test } from "vitest";
import { createCalendar } from "./calendar.ts";
import type { PaymentPage } from "./notion.ts";
import { parseICal } from "./test-utils/ical.ts";

const richText = (plainText: string) => ({
  type: "text",
  text: { content: plainText, link: null },
  plain_text: plainText,
  href: null,
});

const buildPage = (page: {
  id: string;
  title: string[];
  description: string[];
  date: { start: string; end: string | null } | null;
  url: string;
}): PaymentPage => ({
  id: page.id,
  properties: {
    "Campaign Name": { title: page.title.map(richText) },
    Description: { rich_text: page.description.map(richText) },
    Date: { formula: { date: page.date } },
  },
  url: page.url,
});

const defaultPage = {
  id: "page-1",
  title: ["キャンペーン"],
  description: ["説明"],
  date: { start: "2026-12-01", end: null },
  url: "https://www.notion.so/page-1",
};

const renderEvents = (pages: PaymentPage[]) => parseICal(createCalendar(pages).toString()).events;

describe("createCalendar", () => {
  test("カレンダー名、タイムゾーン、6時間の更新間隔を設定する", () => {
    const { calendar } = parseICal(createCalendar([]).toString());

    expect(calendar["X-WR-CALNAME"]).toBe("還元系カレンダー");
    expect(calendar["X-WR-TIMEZONE"]).toBe("Asia/Tokyo");
    expect(calendar["REFRESH-INTERVAL;VALUE=DURATION"]).toBe("PT6H");
  });

  test("ページが0件のときは、イベントのないカレンダーを返す", () => {
    expect(renderEvents([])).toEqual([]);
  });

  test("日付順に並べ替えず、渡されたページの順に終日イベントを作る", () => {
    const events = renderEvents([
      buildPage({ ...defaultPage, id: "later", date: { start: "2027-01-15", end: null } }),
      buildPage({ ...defaultPage, id: "earlier", date: { start: "2026-12-01", end: null } }),
    ]);

    expect(events.map(event => [event.UID, event["DTSTART;VALUE=DATE"], event.TRANSP])).toEqual([
      ["later", "20270115", "TRANSPARENT"],
      ["earlier", "20261201", "TRANSPARENT"],
    ]);
  });

  // 終日イベントのDTENDは終了日を含まないため、Notionの終了日の翌日にする
  test.each([
    { case: "年をまたぐ", end: "2026-12-31", expected: "20270101" },
    { case: "月をまたぐ", end: "2027-02-28", expected: "20270301" },
  ])("終了日があるときは、終了日の翌日をDTENDにする（$case）", ({ end, expected }) => {
    const [event] = renderEvents([buildPage({ ...defaultPage, date: { start: "2026-12-01", end } })]);

    expect(event["DTSTART;VALUE=DATE"]).toBe("20261201");
    expect(event["DTEND;VALUE=DATE"]).toBe(expected);
  });

  test("終了日がないときは、DTENDを出力しない", () => {
    const [event] = renderEvents([buildPage({ ...defaultPage, date: { start: "2026-12-01", end: null } })]);

    expect(event["DTSTART;VALUE=DATE"]).toBe("20261201");
    expect(Object.keys(event).filter(key => key.startsWith("DTEND"))).toEqual([]);
  });

  test("タイトルが複数のリッチテキストに分かれているときは、連結してSUMMARYにする", () => {
    const [event] = renderEvents([buildPage({ ...defaultPage, title: ["コンビニで", "最大10%還元"] })]);

    expect(event.SUMMARY).toBe("コンビニで最大10%還元");
  });

  // iCalのTEXT値では改行が\n、カンマが\,にエスケープされる
  test.each([
    {
      case: "説明が複数のリッチテキストに分かれている",
      description: ["上限は", "1,000円相当"],
      expected: "上限は1\\,000円相当\\nhttps://www.notion.so/page-1",
    },
    { case: "説明が空", description: [], expected: "\\nhttps://www.notion.so/page-1" },
  ])("説明の後に改行とページのURLを付けてDESCRIPTIONにする（$case）", ({ description, expected }) => {
    const [event] = renderEvents([buildPage({ ...defaultPage, description })]);

    expect(event.DESCRIPTION).toBe(expected);
  });

  test("Dateが空のページはイベントにせず、ほかのページはイベントにする", () => {
    const events = renderEvents([
      buildPage({ ...defaultPage, id: "with-date-1" }),
      buildPage({ ...defaultPage, id: "without-date", date: null }),
      buildPage({ ...defaultPage, id: "with-date-2" }),
    ]);

    expect(events.map(event => event.UID)).toEqual(["with-date-1", "with-date-2"]);
  });
});
