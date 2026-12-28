# Meeting working calendar

`src/shared/russian-working-calendar.ts` is the shared source for suggested meeting dates and server validation. It covers the federal Russian five-day working calendar for **2026 and 2027**, including public holidays, observed holidays and annual transfers. Regional holidays and an individual expert's availability are not included. A working Saturday introduced by a transfer is available; ordinary weekends are not.

Suggestions begin tomorrow according to `Europe/Moscow` and search at most 90 calendar days. There is no browser-timezone dependency or runtime third-party request. Invalid dates and years without verified data are unavailable; they must never fall back to a weekend-only calendar. The server independently applies the same rule to prevent submission of a holiday through a modified client.

## Sources

- [Labour Code, Article 112](https://www.consultant.ru/document/cons_doc_LAW_34683/98ef2900507766e70ff29c0b9d8e2353ea80a1cf/): January 1–8, February 23, March 8, May 1 and 9, June 12, November 4, and the general rule for observed holidays.
- [Government decree of September 24, 2025, No. 1466](https://www.consultant.ru/document/cons_doc_LAW_515170/): 2026 transfers from January 3 to January 9 and from January 4 to December 31.
- [Government decree of September 17, 2026, No. 1187](https://www.consultant.ru/document/cons_doc_LAW_544706/): 2027 transfers from January 2 to November 5, from January 3 to December 31, and from February 20 to February 22. February 20, 2027 is a working Saturday.

Sources were checked on December 28, 2026. These are published legal texts; the calendar is not generated from speculative future-year transfers.

## Updating

Before a new year enters the 90-day meeting horizon, verify its published government decree and Article 112, add the year to `supportedCalendarYears`, and add its nonworking and working-weekend exceptions. Add boundary, holiday and working-weekend fixtures in `tests/working-calendar.test.ts`, then run those tests, server validation tests and `npm run check`. Update this document's sources and verification date. Recheck if the government changes transfers during a year. Unknown years deliberately remain unavailable until this update is completed.
