# Project memory

## Product intent & audience

- **MentorBridge**: 1-on-1 college mentorship platform — students discover mentors, book sessions, real-time messaging, video calls, collaborative code editing.
- Audience: three roles per latest vision — Student, Mentor, **and Admin** (admin dashboard, oversight, approvals not yet built).
- Current stage: frontend-only foundation (Next.js 13.5 App Router, TypeScript, Tailwind, shadcn/ui, lucide-react). Full read-only audit completed; no backend code exists.

## Brand personality & voice

- Professional, trustworthy, premium SaaS — not playful or gimmicky.
- Honest about integration status: placeholders labeled clearly, no untested claims in UI.
- Brand mark uses `Landmark` lucide icon ("Bridge" is not a lucide export — avoid invalid icon names).

## Visual design & UX direction

- Clean white/light-neutral backgrounds, dark navy text, blue/purple accents; minimal gradients, no gratuitous animation.
- Inter (body) + Sora (display) fonts; subtle shadows, rounded cards, shared design system in global styles/layout.
- Fully responsive (desktop, tablet, mobile); ~60 shadcn/ui components in the component library.
- Mentor imagery: Unsplash headshots with gender balance.
- Mentorship room: resizable panels — video, chat, file explorer, editor, output, language selector.

## Decisions, constraints & rationale

- 13 routes across 7 page areas: landing, auth flow (signup role/student/mentor, login, forgot-password), student + mentor dashboards, mentor profile (`/mentors/[mentorId]`, statically generated for 6 sample mentors), booking (`/book/[mentorId]`), mentorship room (`/room`).
- Sample data in `lib/data.ts`, shared types in `lib/types.ts`. Demo login buttons route directly into dashboards.
- Integration-ready slots reserved: Supabase (client v2.58 installed but **never imported**, DB empty — 0 tables), LiveKit, Monaco, Yjs, Stripe (not installed).
- Production build and `tsc --noEmit` both pass clean; 47 runtime deps, no vulnerabilities flagged, no exposed secrets.
- Known intentional dead-ends (await backend): all auth submissions, chat send, room leave/screenshare, availability/save persistence, saved-mentors tab hardcoded, footer social icons.
- User follows a strict no-change-without-approval workflow: audits are read-only; wait for approval before modifying files.

## Open questions & assumptions

- Approved roadmap phase 1 (pending user approval): Supabase schema (profiles with 3 roles, sessions, bookings, availability, messages, reviews), email/password auth, RLS from day one.
- Then: wire real data → Stripe payments → Supabase Realtime chat → admin dashboard → LiveKit video + Monaco/Yjs → notifications + reviews.
- Auth is demo-level; billing approach undecided; confirm LiveKit/Monaco/Yjs stack choices before room wiring.