# Management gets a view-only live page by a secret link, fed by a ready extract

Status: accepted (planned, stage 14)

Decided with the owner on 2026-12-24 (idea 026). Until now management saw only Google files refreshed at night or by a button (ADR 0009) and never opened the app. The owner wants to give them the plan to tap on, always fresh and usable without a network. The page is view-only, needs no sign-in and no password: whoever has the link sees it, which is what the management folder on Google Drive already does. The link can be switched off or changed. The page never gets the project's data: a function with a list of allowed fields makes an extract, and the public address serves only that.

Options considered. Accounts for managers with a viewer role: rejected, ADR 0003 has no roles, and people who only look should not need a Google sign-in. A password on the page: the owner chose none; it would travel in the same chat as the link. Reading the database with rules for visitors: rejected, one mistake in a rule opens lengths, reports or e-mails; an extract can leak only what was put into it. Keeping only the sheets and PDF files: they stay, but they are a day old and hard to read on a phone.

## Consequences

- ADR 0009 stays true for the sheets; its sentence that management sees only Google Sheets does not hold any more once stage 14 is live.
- The extract leaves out cable lengths (as the sheets do), MAC and serial numbers, notes, to-dos, contacts, reports, delays, and who did what. A new field of a point stays private until someone adds it to the list; a test guards that.
- The first public address of the NAS copy that answers without a sign-in, apart from the site itself: its limits go to the NAS project with a new version of `docs/nas-requirements.md`.
- Drawings have to be stored on the NAS as well, because a visitor cannot read them from Google Drive: the file store of ADR 0027 comes first.
- NAS copy only; the Firebase and on-device copies keep the sheets and the folder.
