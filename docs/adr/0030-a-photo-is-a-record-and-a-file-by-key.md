# A photo is a project record plus a file under a key, each with its own way to the server

Status: accepted (the store, its queue and the screens built in ticket 13.6; erasing in 13.8 and the archives on Drive in 13.9 are planned)

Decided in «Спека 13» (2026-12-26), on top of ADR 0027 (photos are files on the NAS). The record (`photos`: point, problem mark, arrows, size) is an ordinary project record: the write queue, history, delta reads and the JSON backup carry it. The file goes by itself: a second queue on the phone, in a database of its own, sends the full and the small picture under a key the phone made, through our route `POST /api/pm/file`; `GET /api/pm/file/{key}` gives it to members. Record and file may arrive in any order, and several records may point at one file, because one photo often shows a problem of several points.

Options considered. PocketBase's record API with rules for members: rejected, rule 14 closes it for writing, and a protected file there needs a short-lived pass in the address. The picture inside the write queue: rejected, a request holds 1.5 MB, and one photo would block the small changes behind it. The small picture made by PocketBase: rejected, a photo without a network needs it on the phone anyway. One archive of all photos on Drive: rejected, it would be sent whole every night; so there is one archive per month, sent only when it changed.

## Consequences

- Sending again is harmless: the key is unique, the route answers «there».
- A file without a record, and a record without a file, are normal for a while; the screens say so, the night job erases files nobody names after 60 days.
- A file is erased only when every record that names it was deleted more than 30 days ago, and only after the nightly copy has left the NAS.
- The JSON backup holds the records, not the files: those are in PocketBase's zips and in the monthly archives on Drive, which the restore tool loads apart.
- The service account cannot make files on the owner's Drive: the app makes the empty month files with the owner's permission.
- Stage 14 gives the live page its own way to the few files it shows.
