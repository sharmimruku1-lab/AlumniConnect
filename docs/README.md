# AlumniConnect documentation

Everything about the project lives here, grouped by purpose.

| Folder | What's in it |
|---|---|
| [`requirements/`](requirements/) | [SRS v1.2](requirements/AlumniConnect_SRS_v1.2.docx): what the system must do and the success criteria |
| [`architecture/`](architecture/) | [Architecture v1.0](architecture/AlumniConnect_Architecture_v1.0.md): the full technical design |
| [`guides/`](guides/) | [GUIDE.md](guides/GUIDE.md): how to run and work on the project. [DATABASE.md](guides/DATABASE.md): Postgres setup, reset, seed and demo accounts |
| [`reference/`](reference/) | [API.md](reference/API.md): every implemented endpoint |
| [`planning/`](planning/) | [MVP_ROADMAP.md](planning/MVP_ROADMAP.md): progress against the SRS success criteria and what was built, stage by stage |
| [`journeys/`](journeys/) | [User journeys](journeys/USER_JOURNEYS.md) for students, department admins and super admins ([PDF](journeys/USER_JOURNEYS.pdf)) |
| [`reports/`](reports/) | Project reports (e.g. the FYDP title-phase report) |
| [`archive/`](archive/) | The original design-review handoff (prototype, screenshots), kept for reference |

**Where to start:** new to the project → [guides/GUIDE.md](guides/GUIDE.md). Looking for an endpoint →
[reference/API.md](reference/API.md). Wondering how each role uses the app →
[journeys/USER_JOURNEYS.md](journeys/USER_JOURNEYS.md).

Code lives in [`../apps/web`](../apps/web) (React frontend) and [`../apps/api`](../apps/api) (Express + Prisma backend).
