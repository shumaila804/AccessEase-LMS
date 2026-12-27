# AccessEase — Inclusive Learning Platform

A full-stack semester project demonstrating Human-Computer Interaction (HCI), accessibility, computer graphics and learning progress visualization.

## Technology and architecture
- **Frontend:** React renders the interface; React Router provides page
  navigation, CSS defines presentation and themes, and Vite serves and builds
  the application. Axios sends requests to the API.
- **Backend:** Node.js runs the Express API, which handles application logic,
  authentication, authorization, and database access. Passwords are hashed
  with bcrypt; signed JWTs identify authenticated requests.
- **Database:** SQL.js runs SQLite in the backend process. The database is
  loaded into memory and exported to a local SQLite file after changes.
- **Other browser features:** Recharts provides charts, and browser speech
  synthesis provides text-to-speech where supported.

The existing implementation uses SQL.js rather than Prisma: it accesses
SQLite directly with SQL statements and does not require a separate database
server. It does not use Prisma models or migrations. The original reason for
choosing SQL.js over Prisma is not documented.

In development, the browser loads the React app from Vite and calls `/api`;
Vite proxies those requests to Express on port 5000. The backend reads and
writes `server/data/accessease.sqlite` by default. Accessibility preferences
are also cached in the browser and synced to the signed-in account.

## Requirements
- Node.js 20 or later (Node.js 22 LTS recommended)
- Internet connection for the first dependency installation

## Run on Windows (PowerShell)
1. If using a ZIP, extract it.
2. Open the project root (the folder containing this README and `package.json`) in VS Code.
3. Open Terminal > New Terminal.
4. Run:

```powershell
npm run install:all
```

5. Start the project:

```powershell
npm run dev
```

6. Open `http://localhost:5173`

If PowerShell blocks npm scripts, use `npm.cmd`:
```powershell
npm.cmd run install:all
npm.cmd run dev
```

The root scripts use `npm.cmd` and are intended for Windows. To start the
backend and frontend separately, run these commands from the project root in
two terminals:

```powershell
npm.cmd --prefix server run dev
```

```powershell
npm.cmd --prefix client run dev
```

The backend defaults to `http://localhost:5000`; Vite normally uses
`http://localhost:5173` and prints its actual address on startup.

**Protect existing data:** Back up `server/data/accessease.sqlite` while the
server is stopped before upgrading or demonstrating with important data. On
startup, if the course named `Cybersecurity Fundamentals` is absent, the
existing seed routine deletes the current courses, lessons, enrollments,
progress, assignments and submissions before recreating the bundled catalog.
Do not remove that course without first making a backup.

## Demo accounts
When the users table is empty, the database seeds these accounts:
- Student: `student@accessease.demo` / `Student123!`
- Admin: `admin@accessease.demo` / `Admin123!`

These are public demonstration credentials. Do not use the demo setup for real
accounts or deploy it as-is; the application does not currently offer a
password-change screen.

Students and administrators use the same sign-in page. New registrations are
student accounts; students are sent to `/student/dashboard` and administrators
to `/dashboard`. Admin endpoints verify the current database role on every
request. On startup, existing `Student` and `Administrator` role values are
migrated to `student` and `admin`; back up the database before upgrading.

To add fictional dashboard students to a demo database, stop the server, set
`$env:SEED_DEMO_DASHBOARD='1'` in PowerShell, and start the server once. The
seed does not overwrite existing accounts and the generated students cannot
sign in. Seeded student accounts are excluded from admin student lists, dashboard
analytics and reports unless that variable is set. Remove the environment
variable afterward; do not use demo data in a production database.

The admin dashboard and student list refresh every 30 seconds while visible
and when the window regains focus. Attention flags active accounts after seven
days without account activity, or when overall published-course progress is
below 10% at least three weeks after their first published-course enrollment.
Last activity is recorded on sign-in and authenticated student requests (at
most once per minute); existing accounts are initialized from their saved
registration and learning activity.

Administrators can manage certificate eligibility and issuance under
**Certificates**. New course rules require 100% of published lessons by default.
An optional quiz threshold requires a graded attempt meeting the threshold for
every published quiz; a course with no published quiz remains pending when this
rule is enabled. Attendance/lab verification is optional and must be performed
independently by an administrator; the application does not track attendance.
Issuance and revocation are saved, and revoked records remain in history.
Previews can be printed; the reference is an internal identifier, not an
externally verifiable credential. Students can download printable HTML and
privately verify the current status of their own certificates while signed in.
Downloaded or printed copies cannot reflect later revocation.

The student dashboard’s weekly chart counts completed lessons over the last
seven UTC calendar days; it does not estimate time spent studying.

The calendar supports Workshop events alongside its existing event types.
Quick category chips filter the calendar; example events are never saved.
Select an event for details, or use the day and list views to see more events.
The desktop month view fits on screen when filters are closed; smaller screens
and enlarged text allow wrapping and scrolling.

## Project structure
- `client/` — React interface
- `server/` — Express API and SQL.js database
- `server/data/` — created automatically for the local database

## Creating a course as an administrator
1. Sign in as an administrator and open **Admin Console**.
2. Select **Add new course**, enter the title, category and description, and
   choose the other settings. Choose **Draft** to keep the course out of the
   student catalog, or **Published** to make it visible; the form defaults to
   Published.
3. Select **Create Course**. The server automatically adds a published
   introductory lesson to the new course, even when the course itself is a
   draft.
4. Use the course actions menu to manage lessons, change the course's
   publication status, or create a draft copy. Students can enroll in
   published courses and mark accessible lessons complete.

## Implemented features
- Student registration and login
- Student course catalogue and enrollment
- Lesson reading and completion tracking
- Optional YouTube lesson links accept supported HTTPS YouTube URLs and use
  the privacy-enhanced YouTube embed host. Browser text-to-speech reads lesson
  text, not external video audio; video availability depends on YouTube and the network.
- Saved accessibility preferences
- Platform-wide theme colors, independent of Light, Dark and High contrast modes. High contrast keeps its own colors.
- Browser text-to-speech controls
- Shared control dimensions and theme-aware states are defined in
  `client/src/interactive-controls.css`; calendar date cells and switch tracks
  retain their specialized sizes.
- Accessibility preferences are cached locally and synced to the signed-in
  account when the server is available. If sync fails, changes remain on the
  device and are retried on the next sign-in or reload. The color-vision modes
  adjust theme-based status colors; they do not simulate vision conditions.
  The video audio-descriptions preference is saved and synced, but video
  description tracks are not currently provided or played.
- Progress analytics with chart alternatives
- Admin course/lesson management and student list
- Quizzes, calendar events, reports, and certificate issuance and revocation
- On the admin dashboard, press Enter in search to find courses, student accounts, or report types.

## Not yet available or limited
- Student profile editing and password changes are not available in the app;
  email-based password reset is not implemented.
- The lesson API supports draft and published status, but the admin lesson
  editor does not provide a status selector. New lessons default to Published.
- The audio-descriptions preference is stored, but the app does not supply or
  play video description tracks. Browser speech reads lesson text, not video audio.
- Prisma and OpenAPI/Swagger documentation are not included.
- Certificates are internal records and printable HTML, not externally
  verifiable credentials.

## Notes
- This is a semester-project prototype, not a production-certified learning management system.
- Text-to-speech voices depend on the browser and operating system. Speech
  duration and operating-system voice management are not exposed by the browser;
  the preview shows elapsed time and provides device-settings guidance instead.
- WCAG-related checks must still be performed and documented during testing. The application does not claim full WCAG compliance.
- The backend uses a local SQL.js database file; do not delete `server/data/accessease.sqlite` if you want to retain demo data.
