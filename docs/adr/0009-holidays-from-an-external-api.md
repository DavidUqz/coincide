# ADR 0009: Holidays from an external API

- Status: Accepted
- Date: 2026-12-27

## Context

A meeting proposed for a holiday is useless for a group of students or workers. The app has to know the public holidays of Mexico, which are the ones of article 74 of the Ley Federal del Trabajo.

## Options considered

1. **Calculate them.** The rules are few: fixed dates, some Mondays, and one day every six years. No network, but the rules are ours to maintain, and they change: the day of the presidential inauguration moved from December to October in 2024. Another country would be another set of rules.
2. **A list in the repository, updated by hand or by a scheduled job.** No network for the person, but somebody has to remember it every year.
3. **An API.** Nager.Date is free for non-commercial use, needs no key and allows requests from the browser. It is a dependency that we do not control, and its terms do not promise that it will be available.

## Decision

Option 3, treated as an extra that can fail at any time:

- The app never waits for it. Without an answer, it says that it could not check the holidays and everything else works.
- An answer is kept in the device for a week, which is what the API says in its `Cache-Control` header. After that, if the network fails, the old copy is used: holidays seldom change.
- The answer is checked before using it, and rejected completely if it does not have the documented shape. With half a list, the app would say that a holiday is a normal day.
- We use version 4. Version 3 stops working on January 31, 2027.
- Every week, a workflow asks the real API and compares its dates with the ones of the law. The tests use a stored answer, so they could not notice a change.

Measured from GitHub Actions on 2026-12-27: 1,292 characters, and 305 ms for the first request.

## Consequences

### Positive

- The option of the law does not disappear: its rules are the reference of the weekly check.
- Another country is another code in the address of the request.

### Negative / trade-offs

- The Content Security Policy allows one external domain.
- The provider sees the IP address of the person and the year. The request does not include cookies, the address of the page or anything about the meeting.
- The names of the holidays come in English and are translated in the app. An unknown one is shown in English.
