# Option C: move Skellobis itself to planning.bphamily.com, around a data seam

*Written 2026-12-01. Status: **proposal**, nothing started. Questions marked
**Q-…** need an answer before the step that depends on them.*

## The idea in one paragraph

Since Billy's change of 2026-11-23, his repo (`iambins/billy-dashboard-kit-planning`)
accepts any stack: npm packages, a build, TypeScript, frameworks. So Skellobis
(NestJS + React + Prisma) can run there as it is. Only one thing must change:
**the data**. Company data (restaurants, employees, contracts, logins, Billy's
clock-ins) must come from the socle and never be copied. Planning data (shifts,
absences, publication…) stays in Skellobis's own database. The screens
(`apps/web`) and the rules (`packages/labor-rules`, `*.rules.ts`) are kept. The
plain-JS rewrite in the kit (branch `planning/11-comme-skellobis`) stops.

## What the code looks like today (checked 2026-12-01)

- **Screens are already behind one layer.** `apps/web` reaches the server only
  through `apps/web/src/api.ts`. Nothing to change on that side for the seam.
- **Rules are already separate.** `packages/labor-rules`, `leave.rules.ts`,
  `access/permissions.ts`: pure functions with their own tests.
- **The data layer is not one place.** About 50 files in `apps/api/src` call
  `this.prisma.<model>` directly from the services. The models that belong to
  the company are called this often: `employee` 18, `user` 16, `site` 10,
  `roleGrant` 7, `siteAssignment` 6, `passwordToken` 4, `contract` 1.
  **This is the real work of option C.**
- No hand-written SQL in the services (no `$queryRaw` outside the generated
  client); 9 `$transaction`s. The database is PostgreSQL (23 migrations).
- Foreign keys to employees, sites and users: 69 lines in `schema.prisma`.

## Who owns what (the data contract)

| Prisma model | Owner | In option C |
|---|---|---|
| `LegalEntity`, `Site` | company | read from socle `restaurants` (key = `cle`) — table removed |
| `Employee`, `Contract`, `SiteAssignment` | company | read from socle `salaries` (key = `id`; hours, contract, restaurants) — tables removed |
| `User`, `PasswordToken` | company (manager logins) | replaced by socle `moi` — see **Q-LOGIN**; employee logins see **Q-EMPLOYEE** |
| `RoleGrant` (head chef, site director, multi-site, ops, HR) | **undecided** | socle only gives `admin` / `lecteur` / `maison`, restaurants and the "crayon" — see **Q-ROLES** |
| `Employee.department` (BOH / FOH) | **undecided** | socle has no department, only a `poste` text — see **Q-DEPT** |
| Billy's clock-ins | company | socle `pointages` (read only), as the kit does today |
| `Post`, `SitePost`, `EmployeePost` | planning | stay, re-keyed to `cle` / socle `id` |
| `Shift`, `StaffingNeed`, `Publication`, `DayLock` | planning | stay, re-keyed |
| `AbsenceType`, `Absence`, `LeaveRequest`, `ArchiveRequest` | planning | stay, re-keyed |
| `ClockEvent`, `TimeEntry`, `Device` (the module's own pointeuse) | planning | stay, re-keyed |
| `Notification`, `AuditLog` | planning | stay; who receives a notification depends on **Q-ROLES** / **Q-EMPLOYEE** |

One source of truth: no copy of the employee list that syncs. Planning tables
store the socle's `id` and `cle` as plain strings and read names, hours and
restaurants from the socle when they are needed.

## Steps

**0. Answers first** (see questions below). Steps 2 and 4 cannot start
without Q-LOGIN, Q-DB and Q-ROLES.

**1. Freeze (½ day).** Skellobis gets bug fixes only, no new features. The kit's
rewrite stops; no new cards there. Both stay as the reference for behaviour.

**2. Build the seam in Skellobis, still on PostgreSQL (the main work).**
In `apps/api/src/core`, add one company-data service, for example
`CompanyData` with `me()`, `sites()`, `employees(site)`, `employee(id)`,
`clockings(site, from, to)`. Two versions behind the same functions:
- `PrismaCompanyData`: reads today's tables, so nothing changes yet;
- `SocleCompanyData`: reads `/api/socle/…` (the kit's fictional data locally,
  the real socle online).

Then move every `this.prisma.employee/site/user/contract/siteAssignment/roleGrant`
call in the services onto it, one module at a time (org → people → planning →
leave → timeclock → accounts/me). Tests stay green after each module. At the
end, the services read company data in one place only.

**3. Re-key the planning tables (1 migration).** `employeeId` → the socle's
`id` (text), `siteId` → the restaurant `cle`. Drop the company tables.
Switch to `SocleCompanyData`.

**4. Login.** Replace Skellobis's e-mail + password login with the account given
by the socle (`moi`), as Billy decides in Q-LOGIN. Roles inside the module per
Q-ROLES.

**5. Database.** Either PostgreSQL provided by Billy, or SQLite in `data/` through
Prisma's SQLite adapter (Q-DB). SQLite means the migrations are written again
for SQLite and Prisma's support for this schema (enums) has to be checked first.

**6. Thin slice in Billy's repo.** New branch from `main` of
`billy-dashboard-kit-planning`. Put the Skellobis workspace at the root, keep
`socle/` untouched (Billy rewrites it). The root `package.json` must satisfy his
server: `npm ci`, `npm run build`, `npm start`, listen on `PORT`, keep
everything that must survive (database, shift files) in `data/`. First goal:
log in → one week of one restaurant from the fictional socle → save one shift
→ online on planning.bphamily.com. Push to `main` only with your go.

**7. Check feature by feature against today's Skellobis.** It is the same code,
so this is a check, not a rewrite: week / day / month grid, staffing needs,
publication per team, Badgeuse and day lock, absences and leave approval,
pointeuse, archive requests, notifications, employee page. Also decide on what
only the kit has (Q-KIT).

**8. Data and switch-over.** Import whatever real planning data exists (Q-DATA),
run in parallel if needed, then remove the kit's plain-JS module from `main`
(it stays in git history and on its branches).

## Questions

For you:
- **Q-DATA.** Does any real planning data exist anywhere (in Skellobis or in the
  kit's `data/` online), or is everything demo data so far?
- **Q-KIT.** The kit has features built after or apart from Skellobis (for
  example the staffing needs as a list of shifts, T4.32–T4.35). Bring them
  over to Skellobis, or drop them?
- **Q-DB.** Prefer PostgreSQL (ask Billy; least change to the code) or SQLite
  (nothing to ask; migrations rewritten)?
- **Q-FREEZE.** OK to freeze Skellobis features and stop the kit rewrite from now?

For Billy (some are already open in the kit's `docs/QUESTIONS.md`):
- **Q-LOGIN (= B1).** On planning.bphamily.com, how does the app know who is
  logged in, and how does its server read the socle with that person's rights?
- **Q-EMPLOYEE (= B2, B12).** Employees have no dashboard login. Can the app give
  them its own login (employee page, notifications), and may it keep their
  e-mail for that, or must it always read it from the socle?
- **Q-ROLES.** Can the socle say who is head chef, site director, multi-site,
  ops, HR? If not, may the app keep its own table of roles inside the module
  (the contract allows "les rôles à l'intérieur de ton module")?
- **Q-DEPT.** Can `salaries` carry kitchen / salle, or does the app keep it?
- **Q-DB.** Is PostgreSQL available on the server (with its address given as a
  variable)? Also the secrets Skellobis needs (`JWT_SECRET`, `SMTP_URL`) if
  login or e-mail stay in the app.
- **B10.** Shift attachments: confirm `data/` is the place.

## My own choices in this plan (to confirm)

- The name `CompanyData` and its function list.
- The order of modules in step 2.
- Doing the seam in the Skellobis repo first (on PostgreSQL, behaviour
  unchanged) before moving anything into Billy's repo, so each step is
  testable on its own.
- Re-keying in one migration rather than keeping old numeric ids alongside.
