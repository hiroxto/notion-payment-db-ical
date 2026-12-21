// プロパティ名（パラメーターを含む）から値を引ける形。例: { "DTSTART;VALUE=DATE": "20261201" }
type ICalProperties = Record<string, string>;

const toProperties = (lines: string[]): ICalProperties =>
  Object.fromEntries(
    lines.map(line => {
      const separator = line.indexOf(":");
      return [line.slice(0, separator), line.slice(separator + 1)];
    }),
  );

// iCalの折り返し行を戻し、カレンダー自体のプロパティとVEVENTごとのプロパティに分ける
export const parseICal = (ics: string): { calendar: ICalProperties; events: ICalProperties[] } => {
  const lines = ics
    .replace(/\r\n[ \t]/g, "")
    .split("\r\n")
    .filter(line => line !== "");

  const calendarLines: string[] = [];
  const events: ICalProperties[] = [];
  let eventLines: string[] | null = null;
  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      eventLines = [];
    } else if (line === "END:VEVENT" && eventLines !== null) {
      events.push(toProperties(eventLines));
      eventLines = null;
    } else if (eventLines !== null) {
      eventLines.push(line);
    } else {
      calendarLines.push(line);
    }
  }

  return { calendar: toProperties(calendarLines), events };
};
