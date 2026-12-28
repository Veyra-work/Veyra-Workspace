# VEYRA Workspace — Frontend Visual & 3D Evidence (`REVIEW_EVIDENCE/`)

Captured directly from a local production build (`next start` on `127.0.0.1:3145`) using Google Chrome headless via Chrome DevTools Protocol (SwiftShader WebGL), with zero Supabase credentials configured.

## Desktop Screenshots (`desktop_1440x900/`)
- `01_login_1440.png` — Login page with live S1 3D Convergence Relic & Liquid Glass form
- `02_invite_invalid_1440.png` — Invitation acceptance route (invalid/unconfigured state)
- `03_dashboard_1440.png` — `/demo` Home Dashboard with live S2 3D Dashboard Pulse
- `04_tasks_board_1440.png` — `/demo/tasks` Kanban Board (`To Do → In Progress → Review → Done` + separate `Blocked` condition)
- `05_tasks_list_1440.png` — `/demo/tasks` accessible List View alternative
- `06_teams_3d_1440.png` — `/demo/teams` live S3 3D Department Constellation
- `07_teams_grid_1440.png` — `/demo/teams` accessible Grid alternative
- `08_content_1440.png` — `/demo/content` Content Calendar cards/list preview
- `09_updates_1440.png` — `/demo/updates` `Done`/`Doing`/`Stuck` report preview
- `10_meetings_1440.png` — `/demo/meetings` before action-item conversion
- `11_meetings_converted_1440.png` — `/demo/meetings` after local duplicate-safe action-item conversion
- `12_notifications_1440.png` — `/demo/notifications` alert center preview
- `13_settings_1440.png` — `/demo/settings` security isolation notice + 3D asset credits
- `14_login_reduced_motion_fallback_1440.png` — `/login` under `prefers-reduced-motion: reduce` (SVG fallback active, WebGL disabled)

## Mobile Screenshots (`mobile_390x844/`)
- `01_login_390.png` through `10_settings_390.png` — Corresponding screens at `390×844` (`deviceScaleFactor: 2`)
- `11_mobile_nav_drawer_390.png` — Mobile Liquid Glass `More` navigation drawer

## Walkthrough Videos (`videos/`, WebM VP9/VP8)
- `01_login_3d_animation.webm` — Live S1 canvas stream with pointer parallax sweep
- `02_dashboard_3d_pulse.webm` — Live S2 canvas stream showing floating pulse & progress arc
- `03_teams_3d_constellation.webm` — Live S3 canvas stream hovering across all 3 sculptural team motifs
- `04_kanban_drag_and_drop.webm` — Real mouse drag-and-drop (`DEMO-103`) + List View toggle
- `05_navigation_transitions.webm` — Walkthrough across all 8 `/demo/*` routes + meeting action-item conversion
- `06_mobile_walkthrough.webm` — Mobile `390×844` walkthrough including drawer & 3D constellation

## Evidence Limitations (Honesty Note)
- **Task Details (`/tasks/[id]`) & Task Creation Modal (`/tasks?new=1`):** Exist in the real authenticated codebase (`src/components/features/tasks/`), but require a live Supabase session to render. Demo mode does not duplicate those forms, and no new functionality was added during handover packaging.
- **Valid-Token Invitation Acceptance Form:** Requires a live Supabase database row with a real hashed invite token.
