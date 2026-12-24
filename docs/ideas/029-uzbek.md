# Idea 029: The app and «Словарик» in Uzbek

Status: planned — stage 16, the last one; ask the owner before starting whether it is still wanted
Added: 2026-12-24

## Why

Some of the owner's helpers speak Uzbek and know neither Hebrew nor the trade words. The app is in Russian, English and Hebrew.

## Scenario

1. A helper opens ☰ → «🌐 Язык» → «Oʻzbekcha».
2. The screens they use are in Uzbek; «Словарик» gives the trade word in Hebrew letters, how it sounds, and what it means in Uzbek.

## Behaviour

- A fourth language next to the three; the daily report, the sheets and the PDF files keep their languages.
- The names of works, types and devices get an Uzbek name, like the English one (`nameEn`); without it the Russian name shows.
- A phrase without a translation shows in Russian.

## What changes in existing behaviour

Nothing for the other languages. A new phrase of the app would need a fourth translation from then on (rule 12): every later ticket gets longer.

## Data and external services

An optional name on works, types, devices, cables and problems. No external service.

## Edge cases

- Long Uzbek words on narrow buttons.
- A phone with the Cyrillic keyboard: search and names are not affected.

## Out of scope

- Translating what people type.

## Decisions

- Last in the plan; the owner decides when it comes up — owner.

## Owner check

A helper reads the main screens and says what is wrong.

## Tests

- The coverage test takes the new language in, or a shorter list of screens if the stage decides so.

## Open questions for the stage

- Whether it is still needed.
- Latin or Cyrillic letters.
- Everything (3,111 phrases on 2026-12-24) or only what a helper uses: the plan, points, works, «Словарик». Proposed: only that.
- Who checks the translation.
