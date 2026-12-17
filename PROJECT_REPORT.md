# Office Hours - Campus Mentor Hub

## Project Report

- **Project:** Office Hours / Campus Mentor Hub
- **Report date:** December 17, 2026
- **Repository:** Nikhil-Web-Developer/campus-mentor-hub
- **Project state:** Functional frontend prototype with Clerk authentication integration
- **Primary purpose:** A one-to-one mentorship platform for college students and industry professionals

## 1. Executive Summary

Office Hours is a responsive web application designed to connect students with vetted industry mentors. The current implementation provides a complete interactive product experience for mentor discovery, student and mentor dashboards, session booking, role-based Clerk authentication, and a preview of the mentorship collaboration room.

The project is built with Next.js 15, React 19, and TypeScript. It includes a polished landing page, protected role-specific dashboards, detailed mentor profiles, a 14-day-style session booking flow, reusable UI components, and a room interface prepared for future real-time video, chat, code editing, and collaboration services.

The current build and type checks pass. The implementation is suitable for demonstration and further product development. Live booking persistence, real video calls, live messaging, collaborative editing, code execution, and payment processing are not yet implemented and remain clearly identified as prototype or backend-integration areas.

## 2. Objectives

The project addresses the following goals:

- Make qualified industry mentors discoverable by students.
- Help students find mentors by name, company, and skill.
- Provide separate experiences for student and mentor users.
- Allow students to request mentorship sessions.
- Allow mentors to manage requests, availability, sessions, rates, and profile information.
- Provide a private collaboration room containing video controls, chat, files, code editing, and session notes.
- Use role-based authentication and route protection.
- Deliver a responsive, reusable, and consistent user interface.

## 3. Technology Stack

| Area | Technology |
|---|---|
| Framework | Next.js 15.5.29 |
| UI library | React 19.3.1 |
| Language | TypeScript 5.2.2 |
| Styling | Tailwind CSS 3.3.3 |
| UI primitives | Radix UI |
| Components and icons | Lucide React |
| Authentication | Clerk |
| Forms and validation | React Hook Form, Zod, Hook Form Resolvers |
| Date utilities | date-fns |
| Resizable layouts | react-resizable-panels |
| Charts and data UI | Recharts |
| Notifications | Sonner |
| Package manager | npm |
| Deployment support | Netlify Next.js plugin |

## 4. System Architecture

The application follows the Next.js App Router structure.

- `app/` contains pages, layouts, authentication routes, dashboards, booking flows, mentor profiles, and the mentorship room.
- `components/` contains shared product components and reusable UI primitives.
- `components/ui/` contains the reusable design-system primitives.
- `lib/data.ts` contains demo mentors, sessions, testimonials, requests, and availability.
- `lib/types.ts` defines application data types.
- `middleware.ts` protects private routes and redirects users according to their Clerk role.
- `types/` contains project-specific type declarations.

Data in the current prototype is primarily static or maintained in React component state. Clerk supplies authenticated user identity and role metadata. The application does not yet connect this data to Supabase or another persistent database.

## 5. Completed Features

### 5.1 Public Landing Page

The landing page includes:

- A responsive navigation header.
- Hero section and primary calls to action.
- Platform statistics.
- A four-step “How it works” section.
- Benefits and product feature overview.
- Featured mentor cards.
- Student testimonials.
- Frequently asked questions.
- Mentor recruitment call to action.
- Responsive footer.

The page is implemented in [app/page.tsx](app/page.tsx).

### 5.2 Clerk Authentication

Authentication support includes:

- Clerk sign-in page.
- Clerk sign-up flows for students and mentors.
- A role-selection step.
- Student and mentor account completion.
- Clerk public metadata for storing the selected role.
- Automatic role-based redirection after signup or login.
- A refreshed session flow after role metadata changes.
- Sign-out and account controls through Clerk's user button.

Relevant implementation:

- [app/layout.tsx](app/layout.tsx)
- [app/(auth)/login/page.tsx](app/(auth)/login/page.tsx)
- [app/(auth)/signup/role/page.tsx](app/(auth)/signup/role/page.tsx)
- [app/auth/redirect/page.tsx](app/auth/redirect/page.tsx)
- [app/auth/redirect/refresh-session.tsx](app/auth/redirect/refresh-session.tsx)

### 5.3 Role-Based Route Protection

The Clerk middleware protects:

- Student dashboard.
- Mentor dashboard.
- Booking routes.
- Mentorship room routes.

It also prevents students from opening the mentor dashboard and mentors from opening the student dashboard. Signed-out users are redirected to login.

Route protection is implemented in [middleware.ts](middleware.ts).

### 5.4 Student Dashboard

The student dashboard includes:

- Student profile and account controls.
- Summary cards for sessions and mentors.
- Upcoming and recent session lists.
- A “next session” panel.
- Mentor search by name, company, and skill.
- Skill-based mentor filtering.
- Saved mentor display.
- Student activity history.
- A direct link to the mentorship room.

The dashboard is implemented in [app/dashboard/student/page.tsx](app/dashboard/student/page.tsx).

### 5.5 Mentor Dashboard

The mentor dashboard includes:

- Earnings, session, request, and rating summary cards.
- Profile management controls.
- Hourly rate editing.
- Headline editing.
- New-student acceptance switch.
- Booking request accept and decline interactions.
- Upcoming and past session views.
- A weekly availability editor.
- Email links for accepted or declined requests.

The dashboard is implemented in [app/dashboard/mentor/page.tsx](app/dashboard/mentor/page.tsx).

### 5.6 Mentor Profiles

Each mentor profile includes:

- Name, role, company, and profile image.
- Rating and review count.
- Experience and session count.
- Time zone and languages.
- Professional headline and biography.
- Areas of expertise.
- Education and experience details.
- Hourly rate.
- Direct booking link.
- Related mentor recommendations.

Mentor routes are generated statically from the mentor data and include not-found handling for unknown mentor IDs.

Profiles are implemented in [app/mentors/[mentorId]/page.tsx](app/mentors/[mentorId]/page.tsx).

### 5.7 Session Booking Flow

The booking flow provides:

- A 14-day selectable date range.
- Previous and next week navigation.
- Available time selection.
- 30-minute and 60-minute durations.
- Session topic selection.
- Optional notes for the mentor.
- Live booking summary.
- Automatic total price calculation.
- Confirmation state.
- Navigation back to the mentor profile or student dashboard.

The flow is implemented in [app/book/[mentorId]/page.tsx](app/book/[mentorId]/page.tsx).

### 5.8 Mentorship Room Preview

The mentorship room includes:

- Resizable video and chat panels.
- Participant tiles.
- Camera and microphone toggles.
- Private chat preview.
- File explorer.
- Language and file selectors.
- Read-only code preview.
- Simulated run output.
- Session notes tab.
- Responsive dark collaboration-room layout.

The room is implemented in [app/room/page.tsx](app/room/page.tsx). Video, chat, editing, notes, and code execution are currently interface previews rather than connected real-time services.

### 5.9 Reusable Components

Shared components include:

- Dashboard shell.
- Authenticated dashboard user menu.
- Mentor cards.
- Session cards.
- Stat cards.
- Site header and footer.
- Video, chat, file explorer, and code-editor room components.
- Radix-based buttons, cards, tabs, dialogs, inputs, badges, avatars, and other UI primitives.

### 5.10 Demo Content

The project currently provides data for:

- Six mentors.
- Three featured mentors.
- Upcoming and completed sessions.
- Two booking requests.
- Weekly availability.
- Student testimonials.
- Mentor education, skills, ratings, and career details.

## 6. Application Routes

| Route | Purpose | Access |
|---|---|---|
| `/` | Landing page | Public |
| `/login` | Clerk sign-in | Public |
| `/signup/role` | Student or mentor role selection | Public |
| `/signup/student` | Student registration | Public |
| `/signup/mentor` | Mentor registration | Public |
| `/signup/complete` | Assign Clerk role metadata | Authenticated |
| `/auth/redirect` | Redirect user to the role dashboard | Authenticated |
| `/dashboard/student` | Student dashboard | Student |
| `/dashboard/mentor` | Mentor dashboard | Mentor |
| `/mentors/[mentorId]` | Mentor profile | Public |
| `/book/[mentorId]` | Session booking | Authenticated |
| `/room` | Mentorship room preview | Authenticated |
| `/forgot-password` | Password recovery UI | Public |

## 7. Data and State Management

The current prototype uses:

- Static TypeScript data arrays for mentors and sessions.
- React `useState` for filters, tabs, booking selections, request states, availability, and UI previews.
- Clerk user and session metadata for identity and role.
- Next.js server components and middleware for authentication redirect logic.

No database schema or production API is currently integrated.

## 8. Verification and Quality Status

The following checks have passed:

| Check | Status |
|---|---|
| Production build | Passed |
| TypeScript type check | Passed |
| ESLint | Passed |
| Static page generation | Passed |
| Route compilation | Passed |

The production build compiled successfully and generated 21 static pages/routes. It also passed the build's linting and type-validation stage.

One dependency-maintenance warning was reported: Browserslist data is outdated. This does not prevent the build, but `npx update-browserslist-db@latest` may be run later to refresh it.

## 9. Current Limitations

The following capabilities are represented by demo UI and should not be treated as live production functionality:

- Mentor and session data are not stored in a database.
- Booking confirmation is client-side only.
- Mentor search and filters operate over static demo data.
- Request accept and decline actions reset when the page reloads.
- Availability edits reset unless backed by persistence.
- Profile edits reset unless backed by persistence.
- Mentor search does not use server-side or real-time search.
- Video calls are not connected to a WebRTC or LiveKit backend.
- Private chat does not send or persist messages.
- The code editor is read-only; it does not support Monaco editing or Yjs collaboration.
- “Run” produces simulated output rather than executing code.
- Payment processing is not implemented.
- Email notifications are not implemented.
- Cancellation, rescheduling, and refund workflows are not implemented.
- Session reminders and calendar integrations are not implemented.
- Real mentor verification and review moderation are not implemented.

## 10. Recommended Next Development Phase

To move from prototype to production, the following work is recommended:

1. Add a database and persistent schemas for users, mentors, students, sessions, availability, requests, messages, reviews, and payments.
2. Connect mentor and dashboard CRUD operations to Supabase or another backend.
3. Build server APIs or server actions for booking, acceptance, cancellation, and rescheduling.
4. Integrate LiveKit or another WebRTC platform for video and screen sharing.
5. Add real private chat with persistence and presence.
6. Integrate Monaco Editor with Yjs or another real-time collaboration system.
7. Add secure code-execution infrastructure with sandboxing and language limits.
8. Integrate Stripe or another payment provider.
9. Add email and notification services.
10. Add automated tests for authentication, authorization, booking, and role routing.
11. Add loading, empty, error, and retry states backed by real API responses.
12. Replace demo metrics and testimonials with verified or clearly marked sample content.
13. Add privacy, terms, refund, accessibility, moderation, and data-retention policies.

## 11. Running the Project

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Run verification:

```bash
npm run lint
npm run typecheck
npm run build
```

## 12. Overall Completion Status

The project currently delivers a strong end-to-end UI prototype:

- Public product presentation: Complete.
- Responsive design: Complete.
- Mentor discovery: Complete at demo-data level.
- Mentor profile experience: Complete.
- Student dashboard: Complete at demo-data level.
- Mentor dashboard: Complete at demo-data level.
- Booking interface: Complete at demo-flow level.
- Clerk authentication and role routing: Implemented.
- Protected route middleware: Implemented.
- Collaboration room UI: Complete at preview level.
- Persistent backend and real-time services: Pending.

**Conclusion:** The Office Hours campus mentor hub has a complete, polished frontend foundation and functional authentication role flow. It is ready for backend integration, real-time service integration, database implementation, and comprehensive automated testing.
