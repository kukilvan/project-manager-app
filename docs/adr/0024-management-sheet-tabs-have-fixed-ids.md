# Tabs of management sheets have fixed ids

Status: accepted

Decided in spec 9 (`.scratch/09-field-improvements-4/spec.md`, D2), done in ticket 9.1.

The drawings in the management folder link each point to its row of the main management sheet (idea 010). Such a link names a tab by its id, and it is saved inside a PDF that is rebuilt at other moments than the sheet and that managers download and keep. A rebuild of a management sheet deletes all tabs and adds new ones, until now under random ids, so every saved link would die at the next refresh. So tab `i` of a management sheet always has the id `1000 + i`, and one `batchUpdate` does the replacement: a temporary tab `999`, the old tabs deleted, the new ones added with their ids and final titles, the temporary tab deleted, the formatting. The batch is atomic: if Google refuses it, the sheet stays as it was. Checked on a real sheet, twice in a row (spec 9 § 7).

Considered:
- random ids stored with the table profile — the PDF would need the ids of the latest sheet, which ties the order of the PDF and the sheet updates in the app and in the night job;
- a named range per point — the link would follow the point even after a sort, but the managers' list of named ranges would fill with hundreds of names.

## Consequences

- `1000 + i` must not change: saved PDFs, outside our reach, point at these ids.
- A link names a tab by its place in the file, not by its rack: in the layout «по шкафам» a new rack may shift the tabs after it, and only a freshly built PDF is right then.
- Every management sheet was rebuilt once (`STYLE_V` 9); ids saved before that (bookmarks) stopped working, as after every rebuild until then.
- The rack and labels table «תכנון ארונות ושילוט» is not linked to and keeps random ids.
