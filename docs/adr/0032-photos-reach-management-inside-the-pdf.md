# Photos reach management inside the PDF of the drawing, not as files on Drive

Status: accepted

Decided with the owner on 2026-12-27 (idea 033). Management drawings get a camera at every place, point and open problem with photos, and a tap on it opens the photo.

Options considered. Every photo a file on Drive, the camera a web link: small PDFs, but the night job runs as a service account, which cannot make files on the owner's Drive (ADR 0027), so new photos would wait until the owner opens the app with Google's permission; and hundreds of files would each need sharing. All photos of the project in every drawing: rejected, the same pictures many times over. Chosen: each PDF carries the photos of its own drawing on pages at its end, with links there and back.

## Consequences

- The file is complete by itself: it works downloaded, in a chat and without a network.
- A PDF grows by about 80–150 KB a photo and is sent whole when a photo changes. Drive's old versions of it do not take the owner's space: only the current one and those marked «Keep forever» count, the rest go after 30 days or 100 versions (Drive API, «Manage file revisions» and `quotaBytesUsed`, read 2027-01-01).
- Google Drive's viewer follows the links inside the file when they are GoTo actions; a plain destination works on the iPhone and not on a computer (a sample tried by the owner, 2027-01-01: `.scratch/13-problems-pdf-photos/mockups/photos-in-drawing-sample.pdf`).
- The folder is open to whoever has its link, so photos go in only with the box «Фото на чертежах».
- The click on a point keeps its meaning (the row in the sheet), the camera is a target of its own.
