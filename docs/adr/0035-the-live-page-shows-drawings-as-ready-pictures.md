# The live page shows drawings as ready pictures, not as the PDF

Status: accepted (planned, stage 14)

Decided in «Спека 14» (2027-01-02). The app shows a drawing with MuPDF: the PDF and a reader of 10.4 MB (3.6 MB packed), which draws every piece anew on the phone. The live page (ADR 0026) is opened by managers on any phone, often a weak one, usually once over a mobile network. So the job on the NAS cuts each sheet into pictures of three sizes (1, 2 and 4 pixels per point of the PDF) and puts them into one file, a drawing pack. The page takes the pack whole, keeps it, and the browser shows its pieces without any reader.

Options considered. The PDF with the app's reader: the sharpest at any zoom, but for the owner's two drawings it weighs more (8.0 MB against 6.6), the heavier one takes about 100 MB of memory and 0.2 s a piece even on the PC. Six pixels per point instead of four: sharper, one and a half times the weight; at four the smallest captions in use are readable. Pictures asked for one by one as the manager moves: less to load at first, but the page must work in a basement without a network, and hundreds of small requests run into the limit for guests. A lighter format than PNG: neither MuPDF nor Node makes WebP, and a new package for the job is not worth a megabyte.

## Consequences

- Enlarged past four pixels per point the drawing gets soft. Frames and labels are drawn by the page over it and stay sharp.
- A pack is made once per version of a drawing, 6 to 18 s on the PC, and lies in PocketBase beside the photos, in a collection of its own that the night cleaning of photos does not touch.
- The job reads the PDF from Google Drive with the service account, so the drawing has to be shared with it, as for the night files.
- A new way of showing a sheet (layers switched off by a manager, turning it) needs new packs, not a setting on the page.
