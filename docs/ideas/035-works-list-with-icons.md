# Idea 035: The list of works with icons, sections and an order of its own

Status: done — sliced into `.scratch/13-problems-pdf-photos/issues/18-works-list-order-sections.md`, `19-work-icons.md`; the window, the sections and the order done 2027-01-01 (ticket 13.18), the icons 2027-01-01 (ticket 13.19), both checked by the owner
Added: 2027-01-01

## Why

«Добавить работу» → «Работа» is the phone's own drop-down: about twenty works of «Доп. работа» that differ only by their text, in the order they were once added. When several works are recorded one after another, each has to be searched for again. The phone's drop-down cannot show pictures.

## Scenario

1. ☰ → «Каталог работ» → «↕ Порядок и разделы». The owner adds the section «Установки» to «Доп. работа» and moves works and sections with «▲» and «▼».
2. They open a work: «Раздел» and «Иконка» are in its form. A tap on «Иконка» opens a large set of pictures by groups; they pick one. The same for every work added later.
3. «Добавить работу» → «Доп. работа» → «Работа»: a window of the app. The sections are closed rows: «Установки · 9», «Кидуах · 2». Works without a section stand under them, open.
4. A tap on «Установки», a tap on «Установка шкафа» with its icon: the window closes, the work is chosen. One tap on the section and one on the work.

## Behaviour

- **The window «Работа»:** rows, an icon on the left, the name beside it, the chosen one marked. Sections first, in the owner's order, closed at every opening except the one with the chosen work; then the works without a section. No sections in this type — just the rows. One work only: chosen by itself, as today.
- The texts stay: «Выберите…», «Нет работ, которые ждут эти точки». A section without a suitable work is not shown, its number counts the suitable ones.
- **One work at a time**, as today: after «Сохранить» the form closes.
- **«Несколько работ»** (ticks) gets the same icons and order; the sections are headings there, always open, because ticks in a closed one would not be seen.
- **The order:** sections and works as the owner put them; a work without a place — after them, by name.
- **«Каталог работ»** shows the works by type, inside a type by sections, with icons, in the same order. «↕ Порядок и разделы» turns on the arrows and «➕ Раздел» under each type; the button turns into «✔ Готово». A work moves inside its section; into another one it goes by the field «Раздел» of its form («Без раздела», the sections of its type, «➕ Новый раздел»). A tap on the name of a section in this mode: rename or delete. A deleted section leaves its works without a section.
- **The set of icons:** about 150 line pictures in one style, by groups: cable and pulling, racks and network, cameras and Wi-Fi, doors and access, detectors and alarm, power and batteries, tools and drilling, ducts and boxes, checks and labels, time and paperwork. The color of an icon is chosen beside it from six.
- **From the start** the works of the shared pool have icons the agent picked; the owner changes any. A work of the owner's own without an icon shows the first letter of its name in the same square.

## What changes in existing behaviour

- The phone's drop-down in the field «Работа» of the report form gives way to the window. The other drop-downs stay.
- The order of works in the lists changes at once: by name until the owner sets one.
- Reports, sheets and PDFs do not change: no icons, no sections there.

## Data and external services

- One shared list for all projects (ADR 0033): for a work's id its icon, color, section and place; the sections with their type, name and place.
- The icons are pictures inside the app, no network. Source: an open set with a licence that allows it (Tabler, MIT, or Lucide, ISC — checked in the ticket), only the chosen ones are copied, plus our own for what it lacks: a drill, a cobra, a keystone, a krone.

## Edge cases

- The type of a work is changed: its section belongs to the former type, the work is without a section.
- The list cannot be read (old rules of a Firebase database, no network at the first start): the starting icons and the order by name, no error.
- Two people change different works at once: both changes stay.
- A hidden work («Показывать в списках» off) keeps its look.
- Several kinds of «Установка панели» with the same name: they differ by icon.
- English and Hebrew: a section's name is shown as typed. In Hebrew the icon is on the right.

## Out of scope

- Ticking several works with quantities in one window (the owner: one at a time).
- Icons on the plan, in reports and in sheets; own photos as icons; a search in the window; «often used» on top.

## Decisions

- Rows, not tiles — owner.
- Icons chosen by the owner, also for future works; my choice only at the start — owner.
- Sections inside a type, closed in the report — owner.
- Everything is set in «Каталог работ» only — owner.
- One look for all projects — owner.
- Works without a section are open under the sections — agent: a new work is not lost in a closed row.

## Owner check

In the two tickets.

## Tests

In the two tickets.

## Open questions for the stage

none
