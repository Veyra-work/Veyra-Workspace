# VEYRA Workspace — Page-by-Page Blueprints (`08_PAGE_BLUEPRINTS.md`)

**Shared Chrome (Warm Command Room):**
- **Left Sidebar (`#0B1D27`, `236px` expanded / `72px` collapsed):** Official `VEYRA` wordmark, subtle divider, 8–9 concise single-line links (`Home`, `Task Board`, `My Tasks` [auth], `Teams`, `Content Calendar`, `Weekly Updates`, `Meetings`, `Notifications`, `Settings`), bottom compact user chip + sign out. Active row uses translucent frosted teal pill with subtle champagne-gold left indicator.
- **Single Sticky Top Bar (`52px`, `nav-light` Liquid Glass):** Page breadcrumb/title on left; compact inline `Demo Preview · Read-only` chip (on `/demo/*` only — eliminating the stacked double bar!); `⌘K` search trigger + notification bell + primary context CTA on right.
- **Main Workspace Canvas:** Warm Cream `#F4EFE3`, max-width `1560px`, balanced padding (`px-4 sm:px-5 lg:px-7 xl:px-8 py-5 lg:py-6`).

---

## 1. Authentication (`/login`, `/forgot-password`, `/invite/[token]`) — *Cinematic Nocturne*
```text
┌──────────────────────────────────────────────────────────────────────┐
│ [V EYRA]            (Invitation Only)      ┌───────────────────────┐ │
│                                            │  Welcome back.        │ │
│      [ S1 Convergence Relic ]              │  [Password | Email]   │ │
│      compact height <= min(420px,54svh)    │  Work Email           │ │
│      zero clipping at 1280×720!            │  Password             │ │
│                                            │  [ Sign in to VEYRA ] │ │
│   Focused execution for VEYRA's            │  Need access?...      │ │
│   founding team.  [Pause]                  │  [Explore Demo]       │ │
│                                            └───────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
```
- **Fixes:**
  - Compact `py-4 lg:py-6` + `h-[min(420px,54svh)]` S1 canvas → **fits completely inside `1280×720` with zero scroll!**
  - Replace misleading `•••••••••` password placeholder with crisp `"Enter your password"`.
  - Accessible Radix `Tabs` with `layoutId` pill indicator for `Password | Email Link`.
  - Inline gold-ring error banner, loading spinner disabled state, success confirmation for Email Link & Forgot Password.
  - Consistent shell across `/forgot-password` and `/invite/[token]`.

---

## 2. Home Dashboard (`/` & `/demo`)
```text
┌─────────────────────────────────────────────────────────────────────────┐
│ ┌─ NAVY ANCHOR BANNER (118–132px, rounded-18px) ──────────────────────┐ │
│ │ Good morning, [Name]          [S2 Pulse Arc]   [+ New Task] [Board] │ │
│ │ 2 of 6 tasks done (33%) · 1 blocked · Fri 18:00 IST update due      │ │
│ └─────────────────────────────────────────────────────────────────────┘ │
│                                                                         │
│ [ Assigned: 4 ]   [ Due This Week: 3 ]   [ Overdue: 0 ]   [ Blocked: 1] │
│  (single clean ivory band w/ subtle vertical hairline dividers, not 4   │
│   heavy wireframe boxes — tabular lining numerals!)                     │
│                                                                         │
│ ┌─ Focus Tasks (span 8) ──────────────┐ ┌─ Right Rail (span 4) ───────┐ │
│ │ Clean row list w/ soft hover lift,  │ │ Upcoming Meetings           │ │
│ │ status pill, due date, Blocked tag  │ │ Weekly Update Status pill   │ │
│ └─────────────────────────────────────┘ │ Announcements (pinned top)  │ │
│                                         └─────────────────────────────┘ │
│ ┌─ Department Progress (3 clean horizontal teal bars w/ real %) ──────┐ │
└─────────────────────────────────────────────────────────────────────────┘
```
- **Fixes:** Above-the-fold visibility for **Department Progress** & **Announcements** at `1440×900`; adds **Upcoming Meetings** on `/demo`; computes `/demo` KPIs dynamically from `DEMO_TASKS` (fixes `TD-23`!).
- **Zero fabricated metrics** in authenticated `/` — crafted empty states guide Owner/Members naturally.

---

## 3. Task Board (`/tasks`, `/my-tasks`, `/demo/tasks`)
- **Clip Fix (Exact Math):**
  - Sidebar `236px` + `px-7` (`56px`) → available width at **`1440px` = `1148px`**, at **`1280px` = `988px`**.
  - Column sizing: **`grid-cols-4` on `xl:` (`>=1280px`) with `min-w-0`** (`235px` per lane at `1280px`, `275px` at `1440px`, zero clipping!). Below `1280px`, clean horizontal snap-scroll (`min-w-[260px]` per lane) with subtle right-edge scroll hint + mobile default **List View**.
- **Visual Polish (Ending 5 Nested Borders):**
  - Columns sit on calm **Cream Subtle `#EAE3D3`** rounded lanes (no outer border!).
  - Task cards sit on crisp **Warm Ivory `#FCF9F2`** with `shadow-card` (no heavy border!). Blocked cards get a crisp **3px burnished amber-rust left bar** + compact `Blocked` pill + clean tinted reason strip.
  - **Bottom metadata row:** Avatar circle (initials) + short readable first name/label (`truncate` only at extreme narrow widths) · clean spacing between `💬 2`, `📎 2`, `Dec 29` (human date, not raw `12-29`!).
- **Toolbar (Single Floating `control-light` Liquid Glass Strip):** Search input + Team select + Assignee select (real) + Clear Filters chip + `Board | List` Radix `Tabs` segmented control.
- **Drag-and-Drop Fix (`UI-13`):** Reorder local array immediately inside `handleDragEnd` with midpoint float positioning (`(prev + next) / 2`) so same-column reorders stick smoothly with zero snap-back. Add keyboard/accessible status `<select>` inside List View & Card Menu as drag alternative.

---

## 4. Task Detail (`/tasks/[id]` & Responsive Drawer Option)
- **2-Zone Split (`lg:grid-cols-12`):**
  - Left (`span 8`): Breadcrumb + editable title/description (permission-aware), **Private Attachments** (signed-URL preview/download via `attachmentId` only — 100% preserving `TD-01`/`TD-02`/`NEW-01`!), and **Activity & Comments Timeline** (unified vertical hairline connecting status events & comments).
  - Right (`span 4`, subtle recessed cream panel): Status, Owner, Team, Priority, Due Date (`Asia/Kolkata`), separate `Blocked` switch + mandatory `blocker_reason` textarea, and provenance badge (`From Meeting`).
- Clear read-only states when current user lacks edit permission.

---

## 5. Teams (`/teams`, `/teams/[slug]`, `/demo/teams`)
- **Single Cohesive Layout:**
  - `3D Constellation | Grid` animated segmented control (dynamic subtitle updates with mode — fixes `UI-15`!).
  - **3D Mode:** Deep Navy rounded showcase (`h-[280px]`) housing S3's 3 luminous sculptures + **3 clickable HTML pill labels positioned cleanly underneath each column** (fixes `UI-08` ambiguity!). Below the stage: compact selected-department details panel (Head, member avatars, active goals, task progress bars — **no duplicate full row of 3 cards echoing the pills!**).
  - **Grid Mode:** Clean 3-column architectural bento grid (`bg-ivory`, crisp teal progress bars, head, member count, top 2 goals, open CTA).
- Strict department access checks preserved unchanged.

---

## 6. Content Calendar (`/content` & `/demo/content`)
- **True Month Calendar Presentation (`UI-05`):**
  - **Backend Dependency Check:** `fetchContentData()` (`src/lib/data/workspace-queries.ts:249-277`) **already returns all `content_items` and `content_accounts` with zero date filter** — so `< Today >` month/week navigation is **100% client-side with ZERO backend or migration changes needed!**
  - **Views (`Month | Week | List` Radix `Tabs` segmented control):**
    - `Month`: True 7-column Mon–Sun calendar grid (`Asia/Kolkata` timezone math — fixes `TD-17` UTC shift!), crisp ivory active-month cells, cream muted out-of-month days, `Today` deep-teal circle pill, stage-colored compact content chips (`+N more` popover).
    - `Week`: 7-day horizontal swimlane grouped by day with account tag & platform icon.
    - `List`: Clean sortable pipeline table with Title Case badges (`VEYRA Official`, `Founder`, `Approval`).
  - **Right-Side Glass Preview Drawer:** Clicking any item opens caption/script/platform/stage/account preview + edit trigger.
  - **Explicit Reminder:** Subtle calm badge noting *"Manual publishing only — no auto-posting."*
  - Upgrade `/demo/content` to show the **exact same interactive `Month | Week | List` calendar UI** using fictional sample dates centered on the current month!

---

## 7. Weekly Updates (`/updates` & `/demo/updates`)
- **Literal `\n` Fix (`UI-04`):** Replace escaped `\\n` strings in `src/app/demo/updates/page.tsx:18,22` with real newlines / bulleted prose; remove resize handles on read-only demo view (`resize-none`).
- **Focused Writing Hierarchy:**
  - Compact header strip with **Week Picker (`< Dec 21–27, 2026 >`)** driving existing `?week=YYYY-MM-DD` server param (`key={weekStart}` forces clean state sync — fixes `UI-18`!) + `Asia/Kolkata` deadline pill (`Due Fri 18:00 IST`) + Submission status badge (`Submitted` / `Draft` / `Late`).
  - **3-Column Editorial Writing Canvas** (`Done`, `Doing`, `Stuck`) on crisp Warm Ivory sheets with subtle colored top accent hairlines (Teal / Gold / Burnished Amber) — zero triple-nested borders!
  - Below: Team review section (Owner / Team Heads only, respecting existing RLS).

---

## 8. Meetings (`/meetings`, `/meetings/[id]`, `/demo/meetings`)
- Clean two-column layout: **Meeting Details / Agenda / Notes / Decisions** (left) + **Structured Action Items** (right, subtle hairline rows — eliminating 3 levels of nested borders!).
- Tactile `Convert to Task` button transitioning into linked deep-teal task chip (`VYR-104 · Linked`) using the verified atomic `convert_action_item_to_task` RPC (preserving `NEW-03` & idempotency).
- Remove hardcoded `'DEMO-107'` in `/demo/meetings` (`TD-23`).

---

## 9. Notifications (`/notifications` & `/demo/notifications`)
- Chronological grouped inbox (`Today`, `Yesterday`, `Earlier`) inside a single clean ivory surface separated by hairlines.
- Segmented filter pills (`All`, `Unread`, `Blocked`, `Deadlines`, `Updates`), **humanized Title Case type badges** (fixes `UI-16`!), crisp left gold dot for unread items, one-click deep links to authorised entities.
- Sync `initialItems` via props/effect so refreshes update read states accurately (`UI-18`).

---

## 10. Settings (`/settings` & `/demo/settings`)
- Clean **horizontal/vertical tab layout** (`Profile & 3D`, `Members & Roles`, `Invitations`, `Workspace`, `Audit Log`, `About & Credits`) using installed Radix `Tabs` — replacing one giant 511-line vertical scroll!
- Owner-only sections clearly labeled and gated (backed by real server checks!).
- Curated **timezone `<select>`** (default `Asia/Kolkata` + common IANA zones — fixes `UI-19`!).
- Clean **About & 3D Credits** copy with **zero internal markdown filenames** or developer notes (`UI-17`!).
- Accessible destructive-action confirmation dialogs via Radix `Dialog` (suspend member, revoke invitation).
