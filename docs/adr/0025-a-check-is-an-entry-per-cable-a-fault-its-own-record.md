# A check from the checks window is one entry per cable and day; a cable fault is its own record

Status: accepted (planned, stage 10)

The checks window (idea 014) records a check of one cat7 cable per tap, offline, from several phones. An ordinary entry covers whole points and its `pointIds` is written whole, so two members adding to one shared entry of the day would lose one side's points. Decision, in two parts. **A check or a label tap is an ordinary entry of its own** with one point and a fixed id: `<day>_<work>_<point>_<cable index>` for a check, `<day>_<work>_<point>` for labels. The cable is named by its index in the point (`portIdx`), as the rack panel already does for ports, with `portQty` 1 and the mark `src: 'checks'`. **A fault is a document of the new project subcollection `cableFaults`**: point, cable index, the cable's name at the time of marking, side, wiring standard, cut wires, wire order, shorts, note, who and when marked and solved. An open fault keeps the cable, and so the point, faulty whatever check is recorded later; only closing it changes that.

Options considered. One entry per work and result of the day, as the idea proposed: loses points on an offline merge. One entry per device and day: safe for taps, but the same cable checked on two phones counts twice, and an edit of the entry on another phone still collides. A subcollection of check records with entries derived from them in `buildContext`: also safe, but every place that opens, deletes, exports or rolls back an entry would need a second path for entries that are not stored. Marks on the point document: point fields are written whole (ADR 0017). The fault inside the entry: a fault outlives the day it was marked on, and deleting that day would lose it silently.

## Consequences

- Two phones tapping different cables never write the same document; the same cable on the same day is one document, the later write wins, and it counts once.
- Two phones marking a fault on one cable make two open faults: the window shows the newer, «Решено» closes both. A «Работает» that arrives from another phone does not hide a fault.
- Statuses, reports, history, rollback, backup, the Excel export and the night job read these entries as any others. An app version without this stage reads them too, but calls a double point checked after its first cable.
- A day may hold a hundred small entries, so the day screen and the Excel export show them as one line per work and result.
- The time of the labels, written once for the day, is an entry of its own without points (`<day>_<work>_time`): kept on a label entry, it would go with that label when it is taken back.
- A tap costs one entry, one journal row and two history records. For the owner's 600 cat7 points that is about 1,500 entries over a project's life.
- `shorts` is a list of objects (`[{ w: [1, 6] }]`): Firestore refuses a list inside a list.
- PocketBase needs no migration and `PB_SCHEMA` stays: the write route takes any subcollection name (ADR 0020).
- The cable index is the identity. A renamed point keeps its faults; a fault whose index is beyond the point's cables stays in the list under its stored name until someone closes it.
- A merge of points must move `portIdx` and faults by cable, not only by point.
