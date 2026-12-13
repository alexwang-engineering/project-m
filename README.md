# Project M

Modern LMS replacing a legacy Moodle platform for Merchant Taylors' School.

**Stack:** Next.js (App Router) + React + Tailwind CSS + Supabase (Postgres).
**Core model:** content is addressed by **tags**, not nested folders (e.g. `Y9MA1` = Year 9 Maths Set 1). A page can carry multiple tags; a user's assigned tags determine what they can see/edit.

## Status: locally verified release-1 MVP, not production-authorized

The implemented features below have RLS-backed authorization and automated coverage. Core dashboard journeys work, but real tenant/integration setup and human operational gates remain open. See `docs/operations/release-readiness-matrix.md` for the current boundary and `docs/coordination/ACTIVE_WORK.md` for package history.

- **Content**: tag-scoped pages with a block editor (paragraph/heading/list/quote/code/callout/file/image blocks), page revisions with restore, MPX (`.mpx`) export/import for offline transfer, canonical tag-hierarchy routing.
- **Assessment**: quizzes with a shared, tag-scoped question bank; assignments with student submission and teacher review; a gradebook aggregating both.
- **Scheduling & comms**: calendar (deadline aggregation + standalone events), one-way announcements (not threaded messaging — see below).
- **Access**: role-based auth admission (student/teacher/institution admin), read-only parent/guardian access via admin-attested links and email magic-link sign-in (not Entra — see below).
- **Admin**: roster management, tag creation, CSV-based MIS/SIS roster reconciliation, staged Moodle-migration import, operational reporting (audit log, roster/content summaries).
- **Search**: RLS-scoped full-text search (Postgres `tsvector`/GIN, not `ILIKE`) across pages/assignments/quizzes/announcements/calendar events.
- **File handling**: uploads go through a two-phase flow — the browser only ever creates a `pending` record and uploads bytes to private Storage; a separate out-of-band worker (`npm run verify-uploads`) is the *only* process that can recompute checksums, validate real file signatures, run malware scanning, and mark a file `ready`. Verification work uses recoverable leases, and terminal state plus audit evidence commit atomically. No browser-reachable code path can self-approve an upload.
- **Platform**: strict TypeScript, RLS as the sole authorization layer (no app-level access checks duplicating it), nonce-based CSP with no `unsafe-inline`/`unsafe-eval` in production, automated accessibility coverage (jsx-a11y + axe-core) on every page reachable without a session, GitHub Actions CI (format/lint/typecheck/unit tests/build/e2e/audit + a fresh-database pgTAP run + secret scanning).

## A tour of the app

Every picture below is a real screenshot of this repository running locally (Next.js dev server + the local Supabase stack) on 13 December 2026. The data is synthetic: the lessons, quizzes and assignments come from [`scripts/seed-subject-demo.sql`](scripts/seed-subject-demo.sql), the two accounts are the demo teacher and demo student that script expects, and the student's PDF was written for this tour. No real pupil, staff or school data appears anywhere.

The tour follows one real journey: a student reads a lesson, takes a quiz and hands in work; the teacher reviews it, marks it and releases the mark; the student sees the feedback.

### Signing in to the demo

With `DEMO_MODE=true`, `/demo` signs into one of two synthetic accounts, so a visitor can see the same workspace with student or teacher permissions.

![Demo sign-in: choose the student or teacher view](docs/screenshots/demo-picker.jpg)

### The teacher's dashboard

Content is addressed by tags, not folders. The dashboard shows every page on the teacher's tags (Year 9 sets here), with shortcuts for reviewing work, marking and posting class updates.

![Teacher dashboard with tag chips and recent pages](docs/screenshots/teacher-home.jpg)

Picking a tag narrows everything to that class.

![Dashboard filtered to the Y9MA1 tag](docs/screenshots/tag-filter.jpg)

Resources lists every page and quiz the teacher can manage, with its tags and state.

![Resources table of pages and quizzes](docs/screenshots/resources.jpg)

### Writing a lesson

Pages are built from blocks (callouts, headings, lists, tables, worked examples, video). The editor keeps the title, URL slug and tags at the top, with Duplicate and MPX export for moving content offline.

![Block editor for the Quadratic equations page](docs/screenshots/editor.jpg)

This is the published page the editor produces.

![The published Quadratic equations lesson](docs/screenshots/lesson.jpg)

Search is full-text and scoped by row-level security, so it only returns what this user may see.

![Header search returning the quadratic page and quiz](docs/screenshots/search.jpg)

### The student's side

The student sees the same tag-based dashboard, limited to their own classes.

![Student dashboard](docs/screenshots/student-home.jpg)

A quiz mixes multi-answer and single-answer questions, shows the points for each, and allows up to three attempts (the gradebook keeps the best one).

![Student answering the quadratic equations quiz](docs/screenshots/quiz.jpg)

Handing in work: the student adds a note and a PDF. The upload is not trusted straight away. The browser can only create a `pending` file; a separate worker (`npm run verify-uploads`) checks the bytes and file signature and runs the malware-scanner step before the submission goes through, so the button shows "Checking file…" until then.

![Assignment submission waiting for file verification](docs/screenshots/submit-checking.jpg)

### Marking

The teacher opens the PDF in place, enters a mark and feedback, saves, then releases it. Each step is written to the activity log underneath.

![Teacher reviewing the PDF, entering 78/100 and releasing the mark](docs/screenshots/review.jpg)

The teacher's gradebook shows the result against everything they manage.

![Teacher gradebook showing 78% for the persuasive speech](docs/screenshots/teacher-gradebook.jpg)

### Feedback reaches the student

Once released, the mark and comment appear under the student's submission.

![Student view of the mark and feedback](docs/screenshots/student-feedback.jpg)

The student's gradebook collects the quiz score (marked automatically) and the assignment mark.

![Student gradebook with 78/100 and 5/5](docs/screenshots/student-gradebook.jpg)

The teacher's announcement, posted to the Y9EN1 tag only, shows up for the student.

![Announcement seen by the student](docs/screenshots/student-announcements.jpg)

The calendar pulls quiz and assignment deadlines together, and teachers can add their own events for chosen tags.

![Calendar with deadlines and the create-event form](docs/screenshots/calendar.jpg)

### On a phone

The same pages work at phone width (390 px), with the navigation folded into a menu.

<p>
  <img src="docs/screenshots/phone-home.jpg" alt="Student dashboard on a phone" width="300">
  <img src="docs/screenshots/phone-lesson.jpg" alt="Lesson page on a phone" width="300">
</p>

### Reproducing these screenshots

1. `npx supabase start`, then fill `.env.local` from its output.
2. Create the two synthetic accounts named in `scripts/seed-subject-demo.sql` (for example with the local Auth admin API), give them institutional profiles with the `teacher` and `student` roles, then run the seed script against the local database.
3. Set `DEMO_MODE=true` and the `DEMO_TEACHER_*` / `DEMO_STUDENT_*` variables to those accounts, then `npm run dev` and open `/demo`.
4. To let an upload finish, run `MALWARE_SCANNER=noop-dev-only npm run verify-uploads` (development only). As of this commit the worker verifies the files and then exits with an error once the queue is empty, because `claim_file_for_verification` returns an all-null row rather than nothing.

## Local development

Requirements: Node.js 22.22.2 or a compatible version in the range declared in `package.json`, npm 10.9.8, and Docker (for the local Supabase stack).

```bash
cp .env.example .env.local
npm ci
npx supabase start   # local Postgres/Auth/Storage; fills in the Supabase values below
npm run dev
```

Set the Supabase values in `.env.local` (from `supabase start`'s output) to exercise authenticated or database-backed routes. The dashboard shell renders without them; database-backed pages fail closed until configured.

Run the complete fast verification gate with `npm run check` (format, lint, typecheck, unit tests, production build). Run the browser smoke test separately with `npm run test:e2e` (install its browser once with `npx playwright install chromium`). Run the database test suite with `npx supabase test db`. `npm run verify-uploads` runs the trusted file-verification worker against whatever is currently `pending` — see `lib/files/README.md`.

Release/UAT/support procedures are in `docs/operations/`. `GET /api/health` is the dependency-aware readiness endpoint for an external monitor; it returns 503 without a healthy Supabase Auth service.

## Not yet built / deliberately deferred

Everything here is a named decision (usually an ADR under `docs/adr/`), not an oversight:

- **Real Microsoft Entra SSO.** Auth admission logic exists and is tested, but no real tenant is registered — local development signs in via a temporary, gitignored, never-committed `app/dev-login` bridge that is hard-blocked (real HTTP 404) outside development.
- **Production malware scanning.** The verification worker's scanner is a pluggable interface; only a development no-op adapter exists, and it refuses to run when `NODE_ENV=production`. A real scanner (e.g. ClamAV, a cloud AV API) needs to be wired in and deployed before real uploads go live.
- **Threaded/bidirectional messaging** (ADR-012) — blocked pending a named human safeguarding owner, not a technical gap.
- **SCORM/LTI** (ADR-020) — LTI is fully deferred (no real third-party tool to integrate against in this environment); SCORM playback is *designed* but its build is deliberately deferred because it means running arbitrary third-party JavaScript inside the app, the highest security-stakes surface in this project, and this environment cannot live-verify sandbox isolation.
- **Live MIS/SIS connector** — only CSV-upload reconciliation exists; no live API/webhook integration (ADR-015).
- **Real Moodle `.mbz` reader** — the staged import engine works against structured input; a real Moodle backup-format parser is separate future work (ADR-019).
- **Compliance reporting** (GDPR data-subject/erasure exports, safeguarding audit evidence) — operational reporting exists; compliance exports need a named human privacy reviewer first (ADR-017).
- **Pre-launch operational gates**, none of which are code: a DPIA and safeguarding/privacy sign-off for guardian data, monitoring/alerting, a rehearsed backup/PITR restore, an authenticated WCAG 2.2 AA walkthrough (only unauthenticated pages have automated coverage today), and representative-device performance testing.

## Design constraints (Dashboard)

- Light mode only. `rounded-xl`, high whitespace, no dense "scroll of death."
- Primary/accent: MTBS Navy `#254889`. Neutrals: slate/gray, no other accent color.
- `lucide-react` for icons, Tailwind utility classes — no CSS modules.

## Working with Claude + Codex on this repo

- Claude and Codex should not write to the same working tree at the same time.
- Before Codex touches code here, create a dedicated git worktree + branch for it (`git worktree add ../project-m-codex <branch>`), so Claude's edits and Codex's edits never race on the same files.
- Treat commits/diffs as the handoff boundary — review a branch's diff before merging it back, whichever tool produced it.
