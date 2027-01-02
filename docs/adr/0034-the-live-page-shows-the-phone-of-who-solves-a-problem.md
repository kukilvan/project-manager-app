# The live page shows all photos and the phone of who solves an open problem

Status: accepted (planned, stage 14)

Decided with the owner on 2027-01-02 («Описание 14»). ADR 0026 keeps contacts out of the extract of the live page. The owner wants a manager to call from the page whoever has to solve a problem, as they already can from the PDF list of problems in the management folder. So the extract holds the name, the role and the phone of a person who stands on an open problem. It also holds every photo of points, of places on the plan and of open problems, without a box that turns them off.

Options considered. Name and role without the phone (the agent's proposal, because a link travels further than a folder): the owner chose the call. A box for photos of points and places, as «Фото на чертежах» has: the owner chose all photos always.

## Consequences

- ADR 0026 holds in everything else: the list of contacts, their notes and the phones of people without an open problem never leave the app.
- When the problem is solved or given to somebody else, the phone leaves the extract with it.
- Whoever gets the link sees names, phones and photos; the card «Живая страница» says so. «Сменить ссылку» is the way to close it.
- Photos of solved problems are not on the page.
