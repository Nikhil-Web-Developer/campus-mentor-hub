# Office Hours - Campus Mentor Hub

## Project Report

- **Project:** Office Hours / Campus Mentor Hub
- **Report date:** December 21, 2026
- **Repository:** Nikhil-Web-Developer/campus-mentor-hub
- **Project state:** Functional Next.js application with Clerk authentication and Supabase-backed mentor workflows
- **Primary purpose:** A one-to-one mentorship platform for college students and industry professionals

## 1. Executive Summary

Office Hours is a responsive mentorship platform for students and industry mentors. The application currently provides a polished public website, role-based Clerk authentication, student and mentor dashboards, mentor discovery through Supabase, detailed mentor profiles, a mentor application workflow, an administrative review queue, session booking and mentorship-room interfaces, and reusable UI components.

The project uses Next.js 15 App Router, React 19, TypeScript, Tailwind CSS, Clerk, and Supabase. Authenticated mentor workflows now include public profile fields, private application fields, draft saving, submission, approval/rejection status, and admin approval actions.

Clerk-JWT Supabase persistence is implemented for mentor data, session requests, and accepted-room messages, with RLS restricting access to assigned participants. Accepted sessions use LiveKit for 1-on-1 video, audio, and screen sharing. Mentor availability management and approval workflows, payments, and notifications still need additional production integration.

## 2. Technology Stack

| Area | Technology |
|---|---|
| Framework | Next.js 15.5.29 |
| UI library | React 19.3.1 |
| Language | TypeScript 5.2.2 |
| Styling | Tailwind CSS 3.3.3 |
| Authentication | Clerk 7 |
| Database and APIs | Supabase |
| UI primitives | Radix UI |
| Icons | Lucide React |
| Forms and validation | React Hook Form and Zod |
| Date utilities | date-fns |
| Resizable layouts | react-resizable-panels |
| Charts and data UI | Recharts |
| Notifications | Sonner |
| Deployment support | Netlify Next.js plugin |

## 3. Completed Work

### 3.1 Public Website

- Responsive landing page and navigation
- Signed-in welcome strip based on Clerk role
- Hero, benefits, how-it-works, featured mentors, testimonials, FAQ, and recruitment sections
- Responsive site header and footer
- Consistent Office Hours branding
- Live approved-mentor sections loaded from Supabase
- Explicit handling for mentor-loading errors

### 3.2 Authentication and Access Control

- Clerk sign-in and sign-up flows
- Separate student and mentor signup routes
- Role-selection and profile-completion pages
- Clerk public-role metadata
- Role-based post-login and post-signup redirects
- Protected student, mentor, admin, booking, and room routes
- Signed-out redirect to login
- Name-completion requirement for protected routes
- Student/mentor route separation
- Admin route protection

### 3.3 Supabase Integration

- Server and client Supabase helpers using Clerk access tokens
- Approved mentor lookup from `mentor_profiles`
- Profile-name and avatar lookup from `profiles`
- Approved mentor mapping into application mentor types
- Error states for missing configuration and failed database queries
- Supabase connection-check page
- Supabase-backed landing page and mentor discovery

### 3.4 Student Experience

- Student dashboard shell and account controls
- Upcoming, completed, and next-session panels
- Mentor search by name, company, and skill
- Skill filter controls and reset behavior
- Approved-mentor cards from Supabase
- All-mentors and saved tabs
- Recent activity
- Links to mentor profiles and the mentorship room

Demo session metrics and session records remain in the local data module until session persistence is implemented.

### 3.5 Mentor Application

- Public mentor application fields
- Private application fields visible only to the review team
- LinkedIn, GitHub, portfolio, work email, education, and experience validation
- HTTPS URL validation
- Skills and languages tag editing
- Draft saving
- Submit-for-review workflow
- Application status banner
- Approved, pending, rejected, and resubmission states
- Rejection reason display
- Application reloading after submission
- Supabase RPC submission support

Public fields are stored in `mentor_profiles`; private fields are stored in `mentor_applications`.

### 3.6 Mentor Dashboard

- Earnings, session, and request summary cards
- Collapsible profile-management form
- Mentor application section
- Request accept and decline interface
- Weekly availability editor
- Upcoming and past session views
- Email link for student communication
- Admin-visible status and rejection information

The request and availability actions are still demo-state interactions until session and availability APIs are persisted.

### 3.7 Admin Review

- Dedicated protected `/admin` route
- Admin role verification
- Pending mentor application queue
- Public profile review
- Private application review
- Safe HTTPS external-profile links
- Application checklist
- Required rejection reason
- Server RPC to approve or reject a mentor
- Cache revalidation for admin and mentor dashboard paths
- Pending-only and submitted-only review enforcement

### 3.8 Mentor Profiles

- Dedicated mentor profile routes
- Supabase-approved mentor lookup
- Name, role, company, image, headline, and biography
- Skills and expertise
- Rating and session placeholders when available
- Time zone and languages
- Hourly rate
- Booking and message actions
- Related approved mentors
- Not-found handling for unknown mentor IDs

### 3.9 Session Booking Interface

- 14-day date selection
- Previous and next week navigation
- Time-slot selection
- 30-minute and 60-minute durations
- Session topic and notes
- Live price and booking summary
- Clerk-authenticated booking requests persisted in Supabase with participant-only RLS
- Mentor-profile and dashboard navigation

New requests are saved as pending sessions. Only the assigned student and mentor can view
them, and only the assigned mentor can update their status.

### 3.10 Mentorship Room

- Resizable collaboration layout
- LiveKit video and audio for accepted booking participants
- Camera, microphone, and screen-sharing controls
- Persistent private chat with Supabase Realtime
- File explorer
- Language and file selectors
- Collaborative code editing
- Code execution
- Session notes tab
- Responsive dark interface

LiveKit requires `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` server environment variables.

### 3.11 Reusable Components

- Dashboard shell and role-aware user menu
- Mentor and session cards
- Stat cards
- Public site header and footer
- Mentor application form
- Admin application review
- Profile-completion form
- Student dashboard content
- Radix UI design-system primitives
- Reusable room panels

## 4. Key Routes

| Route | Purpose | Access |
|---|---|---|
| `/` | Landing page and approved mentors | Public |
| `/login` | Clerk sign-in | Public |
| `/signup/role` | Student or mentor role selection | Public |
| `/signup/student` | Student registration | Public |
| `/signup/mentor` | Mentor registration | Public |
| `/profile/complete` | Required name completion | Authenticated |
| `/signup/complete` | Role metadata assignment | Authenticated |
| `/auth/redirect` | Role-based redirect | Authenticated |
| `/dashboard/student` | Student dashboard | Student |
| `/dashboard/mentor` | Mentor dashboard and application | Mentor |
| `/admin` | Pending mentor application review | Admin |
| `/mentors/[mentorId]` | Mentor profile | Public |
| `/book/[mentorId]` | Booking interface | Authenticated |
| `/room` | Mentorship room preview | Authenticated |
| `/debug/supabase` | Supabase connection check | Signed-in |

## 5. Data and Persistence Status

| Area | Current status |
|---|---|
| Clerk identity and roles | Implemented |
| Student and mentor profiles | Partially in Supabase |
| Approved mentor discovery | Implemented through Supabase |
| Mentor applications | Implemented through Supabase |
| Admin mentor decisions | Implemented through Supabase RPC |
| Demo session, mentor, testimonial, and availability data | Local/static |
| Booking records | Persisted in Supabase with participant RLS |
| Availability records | Not persisted |
| Private chat | Persisted for accepted sessions with participant RLS |
| Video conferencing | LiveKit; requires server configuration |
| Collaborative code editing | Live Supabase Realtime broadcast; session content is not persisted |
| Code execution | Sandboxed runner endpoint; requires `CODE_RUNNER_URL` |
| Payments | Not implemented |
| Notifications | Not implemented |

## 6. Verification

Validation commands available in the project:

```bash
npm run lint
npm run typecheck
npm run build
```

The project is configured with ESLint, TypeScript type-checking, and a Next.js production build. Before final delivery of a future change, run all three commands and resolve any new failures.

## 7. Remaining Development

Recommended production milestones:

1. Persist sessions, attendance, cancellations, and rescheduling.
2. Persist mentor availability and calculate it against user time zones.
3. Replace demo dashboard metrics and sessions with database-backed records.
4. Add private-chat presence and read-state tracking.
6. Integrate collaborative editing and secure sandboxed code execution.
7. Add Stripe or another payment and payout provider.
8. Add email, in-app, and calendar notifications.
9. Add automated tests for authentication, authorization, applications, admin actions, booking, and data access.
10. Add moderation, privacy, terms, accessibility, data-retention, and refund workflows.

## 8. Overall Completion Status

**Complete:**

- Public responsive website
- Clerk authentication and role routing
- Supabase-approved mentor discovery
- Student and mentor dashboards
- Mentor profile detail views
- Mentor draft and submission workflow
- Private/public application separation
- Zod application validation
- Admin application review and approve/reject actions
- Booking and mentorship-room user interfaces
- Reusable UI components

**Pending production integration:**

- Persistent sessions and mentor availability
- Real-time video, chat, and collaboration
- Code execution
- Payments and payouts
- Notifications
- Comprehensive automated tests

**Conclusion:** The Office Hours campus mentor hub now has a working frontend, Clerk role-based access, Supabase mentor data, and an end-to-end mentor application and review workflow. It is ready for the remaining production integrations, particularly persistent session operations and real-time collaboration services.
