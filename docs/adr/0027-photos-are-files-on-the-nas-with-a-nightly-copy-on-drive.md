# Photos are files on the NAS, with a nightly copy on Google Drive

Status: accepted (photos on the NAS built in ticket 13.6; the nightly copy on Google Drive is planned, ticket 13.9)

Decided with the owner on 2026-12-24 (idea 025). The app has kept files only on Google Drive (drawings, sheets, PDF copies) and on the phone. Photos are taken on a site, often without a network, and must reach the server without the person thinking about it. The owner first leaned to Drive as the steadier place. On the iPhone Google's permission lasts less than an hour, and renewing it takes the person to Google's page, so photos would wait until somebody remembers them. On the NAS they go out through the same background queue as all other data. The owner agreed: photos on the NAS, a copy on Drive every night.

Options considered: Google Drive only — rejected for the reason above; photos inside records as text — rejected, a record is limited to 2 MB, every phone would read every photo with each record, and the JSON backup in git would grow without end; the private GitHub repository of backups — rejected for the same growth.

## Consequences

- PocketBase gets a collection for files and the schema version goes up; the first migration since the move (`docs/workflow.md`, "A change with new migrations").
- Files are served only to members; the live page (ADR 0026) gets its own way to the few it shows.
- The phone gets a second queue, for files, next to the write queue (ADR 0021).
- The Drive copy is an archive whose contents the job replaces in a file the owner created once: a service account cannot create files on the owner's Drive.
- PocketBase's own nightly zips contain the files, so the space on the NAS is counted anew (R-DATA-1), and «Фото проекта» lets the owner delete what is not needed.
- The Firebase and on-device copies have no photos.
- The same store later holds the drawings for the live page.
