# The icon, the section and the place of a work are one shared list, not fields of the work

Status: accepted (planned, tickets 13.18, 13.19)

Decided on 2027-01-01 (idea 035). The owner wants the icons, the sections and the order of works set once for all projects. But a work lives in every project as its own catalog document, and taking from the pool writes only what a project lacks.

Options considered. Fields of the work, copied through the pool: existing projects would never get a change, and every icon would reach the administrator's inbox as a difference. Fields of the project's catalog only (ADR 0018): a setup per project, which the owner declined. Personal settings of a user: another member would see another list. Chosen: a shared list as ADR 0016 has them, read directly by every project, with a record per work id and a record per section.

## Consequences

- Any member changes the look for everybody; it has no part in reports, sheets, fingerprints or the starter set.
- A work made in one project has its look only there, until the work itself is taken elsewhere with its id.
- The list is optional, as «Роли» are: a database whose rules do not know it shows the starting icons and the order by name.
- The NAS copy: one more kind in the write route, so the schema version goes up, without a migration.
