# Fixtures

These files are never generated again nor formatted. A test that stops passing with them has found a problem.

- `share-v1.txt` — a link in version 1 of the format. The links that people have already shared are like this one, so the app has to be able to open it forever.
- `holidays-mx-2026.json` — real answer of `GET https://nagerholidays.com/api/v4/Holidays/MX/2026`, captured on 2026-12-27. `npm run check:holidays` compares the current one with what the app expects.
