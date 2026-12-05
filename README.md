# GD Dental Lab (GD Manager)

A streamlined, full-stack dental laboratory management application built to track dental prosthesis work, intake details, technician handoffs, referring doctor relationships, and an immutable case history from reception to delivery.

Deployed on Cloudflare Pages: [https://gd-manager.pages.dev](https://gd-manager.pages.dev)

## Frontend 1.4.0

- On phones, the signed-in name and sign-out button sit in the header. A floating bottom bar holds the navigation links and is hidden on case and doctor forms.
- In Doctors, the same pencil and removal icons used in the Register open the edit form and the owner-only removal confirmation. Removing a doctor makes them unavailable for new cases and preserves their profile, existing cases, and history. Owners can reactivate the doctor from their profile.

---

## Overview

GD Dental Lab manufactures custom artificial teeth, bridges, crowns, dentures, and dental prostheses for referring dental clinics. GD Manager answers three everyday questions for lab technicians and reception staff:

1. **Which cases are due?** — Real-time register sorted by earliest due date, with quick filters for **Due today**, **Overdue**, and **Open** cases.
2. **What did the doctor request?** — Intake records with tooth quadrant notation, positive unit quantities, shade, material, line-item instructions, and overall case notes.
3. **Who last changed this case, when and why?** — An immutable, append-only chronological history recording every field modification, status transition, user actor, and server timestamp.

---

## Core Features

### 1. Work Case Register & Smart Queues
- **Urgency Views**: Filter immediately by **Open**, **Due today**, **Overdue**, or view **All cases** (including delivered and cancelled work).
- **Search & Filters**: Search across case numbers (`GD-000123`), clinic references, and doctor names. Filter by assigned doctor, current status, work type, or due date.
- **Server Clock & Timezones**: Urgency is evaluated server-side in the lab’s configured IANA timezone (e.g. `Asia/Kolkata`), preventing client clock skew.

### 2. Multi-Item Case Intake
- **Permanent Lab Numbers**: Server-assigned sequences uniquely identify cases (e.g. `GD-000123`) separately for test (`sample`) and clinical (`live`) datasets.
- **Four-Quadrant Tooth Notation**: Visual tooth selector covering Upper Right (UR), Upper Left (UL), Lower Left (LL), and Lower Right (LR).
- **Extensible Work Types**: Built-in support for Crown, Bridge, Denture, Repair, and Other (with description), plus inline custom work types that persist for the session.
- **Inline Doctor Creation**: Add a referring doctor without losing active draft intake values.

### 3. Case Lifecycle & Status Transitions
- **Standard Lifecycle**: `Received` &rarr; `In production` &rarr; `Ready` &rarr; `Delivered`.
- **Hold & Resume**: Place open cases on hold with a mandatory reason; resuming restores the prior operational state while retaining due-date urgency.
- **Delivery Confirmation**: Modal confirmation stating the GD number and referring doctor before committing handoff.
- **Cancellation & Owner Reopen**: Cancellations record mandatory reasons. Lab owners can reopen mistakenly closed cases (restoring the pre-closing stage) unless a linked remake exists.
- **Linked Remakes**: Delivered cases can initiate a linked remake with its own GD number, schedule, and timeline, retaining the parent case link and inheriting historical doctor associations.

### 4. Immutable History & Audit Log
- **Append-Only Timeline**: Every update, status change, line-item edit, or manual note appends an immutable event with server timestamps and actor identity.
- **Before-and-After Diffs**: Meaningful edits record before/after state snapshots.
- **Case Notes**: Staff can append notes to open cases without advancing the case concurrency version.

### 5. Multi-Tenant Dataset Isolation
- **Sample vs. Live**: A single Supabase instance hosts dedicated `sample` (training/testing) and `live` (production) datasets.
- **Zero Cross-Contamination**: Enforced via PostgreSQL Row-Level Security (RLS) and dataset foreign keys. Sample cases never consume live case number sequences.

### 6. Authentication & Owner Governance
- **Role-Based Access**: `owner` and `staff` roles.
- **Email & Password**: Direct, secure sign-in with verified active profile checks.
- **Staff Invitations**: Owners invite staff via a secure Edge Function (`invite-staff`).
- **Owner Safeguard**: Database triggers prevent deactivating or removing the last working owner in a dataset.

---

## Tech Stack

| Layer | Technology | Description |
| --- | --- | --- |
| **Frontend** | React 19, Vite 8, Tailwind CSS v4 | Responsive Single-Page Application optimized for reception desktops and lab mobile devices. |
| **Icons** | Lucide React | Consistent UI icon set for tooth charts, navigation, and actions. |
| **Backend & DB** | Supabase (PostgreSQL 15+) | Row-Level Security (RLS), custom PL/pgSQL database functions, and GoTrue Auth. |
| **Edge Compute** | Supabase Edge Functions (Deno) | `invite-staff` endpoint for verified owner invitations and email delivery. |
| **Hosting** | Cloudflare Pages | Automated continuous deployment for the frontend web application. |
| **Mobile (Prototype)** | Capacitor | [Android project and build setup](Android/README.md) for the shared React frontend. |

---

## Repository Structure

```
GD Manager/
├── README.md                      # Project documentation (this file)
├── pr.md                          # Comprehensive project reference, decision log & milestones
├── design.md                      # UI and UX layout, color palette, and component specification
├── AGENTS.md                      # Guidelines and rules for autonomous AI coding agents
├── Android/                       # Capacitor Android project
│
└── Web/
    ├── frontend/                  # React 19 client application
    │   ├── src/
    │   │   ├── components/        # Modular UI components (Register, Intake, History, etc.)
    │   │   │   ├── AppShell.jsx           # App layout with responsive navigation & mobile bars
    │   │   │   ├── Register.jsx           # Case register table and search/filter bar
    │   │   │   ├── CaseIntake.jsx         # Case creation and edit form
    │   │   │   ├── CaseDetail.jsx         # Case overview, work items, and action bar
    │   │   │   ├── CaseHistory.jsx        # Chronological audit timeline
    │   │   │   ├── ToothChart.jsx         # Four-quadrant dental tooth selector
    │   │   │   ├── DoctorDirectory.jsx    # Referring doctor list and profiles
    │   │   │   ├── Staff.jsx              # Owner screen: staff invitations and timezone settings
    │   │   │   └── ...
    │   │   ├── Auth.jsx           # Sign-in, invite acceptance, and password recovery forms
    │   │   ├── LabAccess.jsx      # Authentication listener and session admission gate
    │   │   ├── labData.js         # Client API: Supabase reads, writes, and RPC mutations
    │   │   ├── supabase.js        # Supabase JS client configuration
    │   │   ├── caseStatus.js      # Status lifecycle definitions and valid transitions
    │   │   └── workTypes.js       # Dental work type constants
    │   ├── .env.example           # Frontend environment variable template
    │   ├── package.json
    │   └── vite.config.js
    │
    └── backend/                   # Supabase backend configuration and migrations
        ├── supabase/
        │   ├── migrations/        # SQL schema, RLS policies, and business functions
        │   │   ├── 20261130000100_schema.sql                # Core schema, enums, tables, RLS
        │   │   ├── 20261130000200_writes.sql                # Atomic transaction RPCs (save_case, etc.)
        │   │   ├── 20261130000300_reads.sql                 # Paged read queries (list_register, etc.)
        │   │   ├── 20261130000400_provisioning.sql          # Owner bootstrap, invitations, last-owner check
        │   │   ├── 20261130000500_backend_hardening.sql     # Session validation & work-item ID checks
        │   │   └── 20261130000600_password_auth_refactor.sql# AMR password token validation & manual owner bootstrap
        │   ├── functions/         # Edge Functions
        │   │   └── invite-staff/  # Owner-authenticated invitation handler
        │   ├── templates/         # Auth email templates (invite.html, recovery.html)
        │   └── config.toml        # Local Supabase CLI configuration
        ├── README.md              # Backend deployment and database contract reference
        └── package.json
```

---

## Getting Started

### Prerequisites
- **Node.js** (v20+ recommended)
- **npm** (v10+)
- **Supabase CLI** (for local backend development or pushing remote migrations)

---

### 1. Backend Setup (Local Supabase)

1. Navigate to the backend directory:
   ```bash
   cd Web/backend
   npm install
   ```

2. Start the local Supabase stack:
   ```bash
   npm run start
   ```
   *(Note: Requires Docker or Podman running locally. For hosted Supabase, refer to the [Backend README](Web/backend/README.md).)*

3. Inspect stack output:
   ```bash
   npm run status
   ```
   Note the `API URL` and `anon key`.

4. Provision the initial lab owner:
   In the local Supabase Studio SQL editor, run:
   ```sql
   select private.provision_first_owner(
     'sample',
     'Asia/Kolkata',
     '<invited-auth-user-uuid>'::uuid,
     'owner@example.com',
     'Lead Lab Owner'
   );
   ```

---

### 2. Frontend Setup

For local frontend development against the hosted backend, use the [hosted Supabase setup](Web/frontend/README.md#local-development-with-hosted-supabase). The steps below are for the optional local Supabase stack.

1. Navigate to the frontend directory:
   ```bash
   cd Web/frontend
   npm install
   ```

2. Configure environment variables:
   Copy `.env.example` to `.env.development.local`:
   ```bash
   cp .env.example .env.development.local
   ```
   Update `.env.development.local` with your local Supabase values:
   ```dotenv
   VITE_SUPABASE_URL=http://127.0.0.1:54321
   VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_or_anon_key
   ```

3. Start the Vite development server:
   ```bash
   npm run dev
   ```

4. Open the application:
   Navigate to [http://127.0.0.1:5173](http://127.0.0.1:5173) in your browser.

---

## Quality & Verification

Run builds and lint checks across the codebase:

```bash
# Build frontend for production
npm --prefix Web/frontend run build

# Run ESLint
npm --prefix Web/frontend run lint
```

---

## Database Contract Reference

All clinical data modifications pass through atomic PostgreSQL RPC functions to ensure idempotency and history integrity:

| Operation | RPC Interface | Description |
| --- | --- | --- |
| **Intake / Edit Case** | `save_case` | Allocates GD number, inserts/updates work items, records before/after diffs, and logs `Received` or `Edited` event in one transaction. |
| **Lifecycle Transition** | `transition_case` | Handles `start_production`, `mark_ready`, `return_to_production`, `hold`, `resume`, `deliver`, `cancel`, and `reopen`. Validates optimistic version check. |
| **Case Note** | `add_case_note` | Appends an event note to an open case without bumping the case version. |
| **Save Doctor** | `save_doctor` | Creates or updates referring doctor with optimistic version control. |
| **Doctor Active Status** | `set_doctor_active` | Owner action to deactivate or reactivate doctors. Inactive doctors remain visible on past cases but are blocked from new unlinked cases. |
| **Staff Invitation** | `invite-staff` (Edge Fn) | Validates active owner bearer token and sends invitation email. |
| **Sign-out Recovery** | `resolve_write` | Resolves unacknowledged client writes after reconnect or restart. |

For detailed documentation on schemas, tables, and constraints, see [Web/backend/README.md](Web/backend/README.md) and [pr.md](pr.md).

---

## License

Internal proprietary software for GD Dental Lab. All rights reserved.
