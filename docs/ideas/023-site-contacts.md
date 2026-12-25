# Idea 023: «Контакты» — people and the address of the site

Status: taken in — `.scratch/12-report-todos-contacts/description.md`, which changes it in places
Added: 2026-12-24

## Why

The people of a site (the project manager, the electrician, the guard) and its address live in the phone's address book, in chats and in notes. On the site the owner looks for them again every time.

## Scenario

1. «Ещё» → «👤 Контакты», the first row, above «👔 Для руководства».
2. On top: the address of the site with «Waze».
3. Below: people, each with the role under the name and two round buttons, a call and WhatsApp. One tap — the phone is calling.
4. «➕ Добавить»: name, role, phone, note.

## Behaviour

- The contacts belong to the project; every member sees and edits them, offline too.
- The address card: the text of the address, «Waze» (opens navigation), «✏️». «📍 Я сейчас здесь» stores the place of the phone, for a site whose address leads to the wrong gate.
- A row: name, role, «📞» (`tel:`), «💬» (`https://wa.me/<number>`). A tap on the name opens the form. The note is shown under the role.
- Phone numbers are typed as people write them («050-123-4567», «+972 50…»); the buttons get the international form.
- Sorting: in the order the owner sets, new ones last.
- «Взять из другого проекта»: ticks people of another project and copies them.

## What changes in existing behaviour

- One more row on «Ещё». The guide's line on notes says that contacts have their own screen (idea 016 prepares it).

## Data and external services

- A project subcollection for contacts (like `notes`) and an address with optional coordinates on the project. No migration on the NAS copy (ADR 0020); the lists of subcollections in the code grow by one (backup, import, history, night jobs).
- Waze and WhatsApp open by links; nothing is sent to them until the person taps. The place of the phone is asked for only by «📍 Я сейчас здесь».
- Names and phones of people are personal data: they stay in the project's database and its private copies, never in the public repo.

## Edge cases

- No phone in a contact: the buttons are not shown.
- A number that cannot be read (too short, letters): saved as typed, the buttons are off.
- No address: «Waze» is hidden, the card offers to add it.
- WhatsApp or Waze is not installed: the phone opens their site; not our error.
- On a computer «📞» may do nothing: the number can be copied with a tap.

## Out of scope

- Reading the phone's address book: Safari does not let a web app do it.
- Contacts common to all projects.

## Decisions

- Do it; the button stands above «Для руководства» in «Ещё» — owner.
- Contacts per project, with copying from another one — agent: the people change with the site, a few stay.

## Owner check

On the iPhone, NAS copy: add oneself with the number, call, open WhatsApp; the address opens in Waze at the right gate; a second phone or the computer sees the same.

## Tests

- Numbers: local, with +972, with spaces and hyphens, foreign, unreadable.
- The Waze link from an address and from coordinates.
- Backup, import and history carry the contacts.

## Open questions for the stage

- Which roles to offer as quick choices.
- Whether a problem's «Кому решать» (idea 024) may point to a contact.
