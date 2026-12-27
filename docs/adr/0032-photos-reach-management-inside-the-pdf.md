# Photos reach management inside the PDF of the drawing, not as files on Drive

Status: accepted (planned, ticket 13.14)

Decided with the owner on 2026-12-27 (idea 033). Management drawings get a camera at every place, point and open problem with photos, and a tap on it opens the photo.

Options considered. Every photo a file on Drive, the camera a web link: small PDFs, but the night job runs as a service account, which cannot make files on the owner's Drive (ADR 0027), so new photos would wait until the owner opens the app with Google's permission; and hundreds of files would each need sharing. All photos of the project in every drawing: rejected, the same pictures many times over. Chosen: each PDF carries the photos of its own drawing on pages at its end, with links there and back.

## Consequences

- The file is complete by itself: it works downloaded, in a chat and without a network.
- A PDF grows by about 100–150 KB a photo and is sent whole when a photo changes; Drive's old versions take space too.
- The folder is open to whoever has its link, so photos go in only with the box «Фото на чертежах».
- The click on a point keeps its meaning (the row in the sheet), the camera is a target of its own.
