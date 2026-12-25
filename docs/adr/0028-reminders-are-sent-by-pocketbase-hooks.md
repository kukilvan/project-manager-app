# Reminders are sent by PocketBase's own hooks; subscriptions and keys never leave the NAS

Status: accepted (planned, stage 12)

Decided in «Спека 12» (2026-12-25). Urgent to-dos need a notification on a phone whose app is closed (idea 022), that is Web Push: a server signs a message with its key pair, encrypts it for the phone and hands it to Apple, Google or Mozilla. Decision: a cron in `pb/pb_hooks` looks every minute whose hour has come and sends; the signature and the encryption are plain JavaScript in a hook module, because PocketBase's engine offers neither. The key pair and the phones' subscriptions are two PocketBase collections with every API rule `null`: a phone talks to them only through its own routes, and the export to GitHub and Drive does not read them.

Options considered. **The job runner on the NAS** (`nas-jobs.mjs`): Node has the cryptography, but the runner works at night by a schedule of the NAS project (ADR 0019); reminders would need a run every minute, a second secret there and a request for every later change. **A push service of a third party** (Firebase Cloud Messaging, OneSignal): texts of to-dos and one more account outside. **Subscriptions in `prefs`:** no migration, but they would go to every phone of the person and into every backup. Tried before deciding: a message costs about 25 ms in PocketBase's engine, the example of RFC 8291 comes out equal, a real push service delivered one, Apple accepts the signature (`.scratch/12-report-todos-contacts/spec.md` § 9).

## Consequences

- Reminders work on the NAS copy only; the Firebase and on-device copies do not offer 🔔.
- About 200 lines of elliptic-curve, SHA-256 and AES code are ours. They are tested against `node:crypto` and the RFC's example. They protect the text of a reminder and the right to send, nothing else: no sign-in and no data depends on them.
- The first migration since the move: it only adds two collections, and runs on a copy of the real data first.
- PocketBase must reach the push services over HTTPS; the server calls only their hosts, so a made-up subscription cannot aim it at the home network.
- PocketBase's own backups hold the private key. Whoever has it and the subscriptions could send notifications to these phones, and read nothing.
- A restore from the export brings no subscriptions: each phone subscribes again at its next start.
- A phone gets at most one reminder a day; a day is marked before sending, so a crash in between loses a reminder and never doubles it.
- The clock is Israel's, by a rule in the code: PocketBase's engine and its image have no time zone data.
