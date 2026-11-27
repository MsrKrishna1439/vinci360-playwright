# Vinci360 Playwright Tests

## Setup
npm install
npx playwright install chromium

Edit `.env` with your URL / credentials (it is git-ignored).

## Run
npm test              # headless
npm run test:headed   # watch the browser
npm run test:ui       # Playwright UI mode
npm run report        # open the HTML report

## Add Channel – data-driven from Excel
Test data: `test-data/channels.xlsx`, sheet **Channels** (one row = one test).
See the **Instructions** sheet in the workbook for what each column takes.

| Column | Notes |
|---|---|
| Execute | `Yes` / `No` – `No` skips the row |
| TestCaseId | Shown in the test name |
| ChannelType * | facebook / instagram / news / twitter / youtube |
| PageType | facebook / instagram only: Public / Private / Profiles |
| App | facebook / instagram only: App dropdown text (e.g. `JP App`) |
| ChannelName * | `{{timestamp}}` is replaced with the run time (keeps names unique) |
| URL * | Typed for youtube / twitter / news; for facebook / instagram, the page name from the dropdown |
| Party * | BJP(AP) / JANASENA / Neutral / TDP / YSRCP |
| Zone, Parliament, Constituencies | Exact dropdown text (each loads after the previous one) |
| Group *, SubGroup, Keywords | Multi-select: separate several values with `;` |
| Email, Phone | Text |
| Status | Active / Inactive |
| ConsiderKeywordsForStreaming, EnableSchedule, EnableEngagementUpdate | Yes / No |

\* = required

```powershell
npm test                                   # fill the form and click Add Channel for every Execute=Yes row
$env:DRY_RUN="true"; npx playwright test   # fill + validate every field but do NOT click Add Channel
npm run excel:sample                       # regenerate the sample workbook (overwrites test-data/channels.xlsx)
```
Use another file or sheet with the `CHANNEL_DATA_FILE` / `CHANNEL_SHEET` env vars.

## Add social media channels (YouTube / Instagram / Twitter) – just Group + Link
List file: `test-data/social-channels.xlsx` (create the template with `npm run excel:social`).
One sheet per platform – **YouTube**, **Instagram**, **Twitter** – with two required columns:

| Column | Notes |
|---|---|
| Group * | Exact group name from the app (dropdown in the sheet). Several: separate with `;` |
| ChannelLink * | `https://www.youtube.com/@abc`, `instagram.com/abc`, `x.com/abc`, or just `@abc` |
| Execute | `No` skips the row (blank = Yes) |
| ChannelName, Party, SubGroup, … | Optional. Name defaults to the handle from the link, Party to `Neutral` |

Headers are matched loosely (`Link`, `URL`, `Channel Link` all work). Sheets can also be named anything
if there is a `Platform` column, or the platform is detected from the link. The same link listed twice is added once.
Defaults: Status Active, Instagram Page Type Public, Consider Keywords No, Enable Schedule Yes, Enable Engagement Update Yes
(add a column named after the field to override, e.g. `Status`).

```powershell
npm run test:social                                    # add every channel in the list
$env:DRY_RUN="true"; npm run test:social               # fill + check every form, do NOT add
$env:PLATFORM="instagram"; npm run test:social         # only one platform (comma-separate for several)
$env:SOCIAL_CHANNEL_FILE="C:\path\my-list.xlsx"; npm run test:social   # use your own workbook
```

## Speed / reliability
- `tests/auth.setup.ts` logs in **once per run** (up to 3 attempts – the login API sometimes returns 401
  "not a valid user for this domain" for a valid user) and saves the session to `.auth/` (git-ignored).
- `fixtures/test.ts` restores that session in every test and answers the slow `keywords/all/` request
  (~15–25s) from the copy saved at the start of the run.
- Tests open Manage Channels directly and Excel rows run in parallel (3 workers).
