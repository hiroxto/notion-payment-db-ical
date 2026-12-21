import ical, { type ICalCalendar, type ICalEventData, ICalEventTransparency } from "ical-generator";
import type { PaymentPage } from "./notion.ts";

export const createCalendar = (pages: PaymentPage[]): ICalCalendar => {
  const calendar = ical({
    name: "還元系カレンダー",
    description: "Notionの還元系カレンダーをiCalに変換したカレンダー",
    timezone: "Asia/Tokyo",
    ttl: 60 * 60 * 6, // 6 hours
  });

  for (const page of pages) {
    const date = page.properties.Date.formula.date;
    if (date === null) {
      continue;
    }

    const campaignName = page.properties["Campaign Name"].title.map(t => t.plain_text).join("");
    const descriptionText = page.properties.Description.rich_text.map(t => t.plain_text).join("");

    const eventDetails: ICalEventData = {
      id: page.id,
      start: new Date(date.start),
      summary: campaignName,
      description: `${descriptionText}\n${page.url}`,
      allDay: true,
      transparency: ICalEventTransparency.TRANSPARENT,
    };

    if (date.end) {
      const end = new Date(date.end);
      end.setDate(end.getDate() + 1); // Add one day for all-day events
      eventDetails.end = end;
    }
    calendar.createEvent(eventDetails);
  }

  return calendar;
};
