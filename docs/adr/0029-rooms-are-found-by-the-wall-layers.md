# A room on a drawing is found by the drawing's own wall layers; without them the card gets a fixed piece

Status: accepted (planned, stage 13)

Decided in «Спека 13» (2026-12-26). A card of the problem list shows the room of its points (idea 024). The description tried to find rooms by dark pixels: 14 of the owner's 29 points came out right, because a door's block is drawn over the wall and breaks it. The drawings come from Revit and AutoCAD and keep their layers in the PDF, with the usual names (`A-WALL`, `A-DOOR`, `A-GLAZ`, `S-COLS`). Decision: only the layers of walls and doors are drawn into a grid, and the empty cells are split into regions; a door's own symbol, its leaf and arc, closes the opening. A point takes the region its caption stands in. A region that is too long, too thin or missing gives a piece of a fixed size, and a finger can set the piece. On the same 29 points: 25 right rooms, 4 fixed pieces, no wrong room; no wrong one in a look at 65 other points of two drawings.

Options considered: closing wall gaps by their width in the picture — rejected, narrow corridors close too, and furniture and texts count as walls; asking a person to mark the rooms once per drawing — rejected, hundreds of rooms and new versions of a drawing; a picture model outside the app — rejected, the app works offline and the drawings are the customer's.

## Consequences

- A drawing without such layers (a scan, another office's names) has no rooms, only fixed pieces. The names are one list in `src/tohnit/rooms.js`, extended when such a drawing comes.
- Sizes are counted in caption heights: the app does not know the scale of a drawing.
- A wrong room is worse than none: the limits lean to the fixed piece.
- The same layers give the number of a room; its name does not come out as readable text.
- The phone and the night job run the same code, so both show the same pieces.
