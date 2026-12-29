# VEYRA Workspace — Reference Research (`02_REFERENCE_RESEARCH.md`)

**Date:** 2026-12-29 (IST)  
**Sources:** Live brand reference (`https://veyra-prototype-sigma.vercel.app/`), `uidiscovery` real-product screen catalog, and `21st.dev` interactive component library.  
**Rule:** Extract structural principles, optical craft, and interaction ergonomics — never copy proprietary branding or layout verbatim.

---

## 1. Original VEYRA Prototype (`step_22_shot_1` → `step_22_shot_4`)
- **Chapter IV Cream + Frosted Ivory Glass (`step_22_shot_4.png`):** Proves `#F4EFE3` warm cream paired with deep navy ink (`#0B1D27`), crisp serif headings (`Cormorant Garamond`), hairline gold-to-teal underline rules, and a raised **frosted ivory floating pill navbar** reads unmistakably as VEYRA — **far richer** than the current all-dark workspace.
- **Champagne Gold CTA:** Angled brushed gradient (`#E2CA90 → #C9A96B → #B59250`) with dark ink (`#091319`), top specular edge, soft outer warm shadow, and hover diagonal sheen.
- **Sculptural Glass Medallions (Ch. III & IV):** Translucent concentric optical discs and gold contours feel architectural rather than gimmicky — ideal inspiration for **S2 Dashboard Pulse** and **S3 Department Constellation**!

---

## 2. `uidiscovery` Real-Product Pattern Studies

| Pattern Area | References Reviewed | Extracted Design Principles for VEYRA |
|---|---|---|
| **Executive Dashboard & Sidebar** | Mistral AI (`screen:0421783c`), Mintlify (`screen:851ba59a`), Stripe (`screen:1bbafee3`) | Calm single-row KPI bands with `tabular-nums`, generous outer canvas breathing room, clear focal hierarchy (top urgent work above secondary stats), restrained divider hairlines rather than wrapping every metric in heavy borders. |
| **Kanban Board Ergonomics** | Trello (`screen:027b1a4d`), Airtable (`screen:09dbc572`), Monarch (`screen:0d1e501c`) | Tinted, borderless-feel lanes (`soft neutral/teal wash`) letting white/cream task cards lift cleanly by subtle shadow + surface step instead of 5 nested borders; crisp priority/date chips separated spatially; non-truncated assignee avatar + short name. |
| **Editorial Content Calendar** | Amie (`screen:544aec86`), Airbnb (`screen:50ab8cfa`), GetYourGuide (`screen:0e5fd66a`) | Clean 7-column month grid with crisp day numerals, `Today` pill indicator in deep teal, color-coded stage pills truncated cleanly (`+N more` popover), smooth `< Today >` month navigation, and paired right-side preview drawer. |
| **Task Detail & Activity Timeline** | Monarch (`screen:0d1e501c`), Klaviyo (`screen:0cf12130`), Dropbox Paper (`screen:12e57e58`) | Two-zone inspector/detail layout: focused prose + attachments on left, structured metadata rail (status, owner, priority, due, blocked state) on right, and calm vertical timeline connecting status events & comments. |

---

## 3. `21st.dev` Interactive Component Principles

| Interaction | Reference ID / URL | Principle Adopted (Built Cleanly In-House w/ Installed Radix + Motion) |
|---|---|---|
| **Optical Liquid Glass Buttons & Pills** | `id 47153` (`liquid-glass-button`), `id 44445` (`liquid-glass-button`), `id 12460` (`apple-tahoe-liquid-glass-button`) | Concentric outer bezel + inner specular top lip + subtle chromatic edge refraction applied **only** to floating controls, pills, toolbars, and active indicators — keeping text 100% undistorted. |
| **Collapsible Sidebar Rail** | `id 50363` (`xevrion-collapsible-sidebar`), `id 44970` (`liquid-glass-expandable-sidebar`), `id 29334` (`animated-sidebar`) | Labels fade/step aside quickly (`~120ms`) *before* width narrows (`248px ↔ 72px`, `240ms`), preventing text wrapping/jitter during collapse; active row glides with `layoutId` pill. |
| **Animated Segmented Controls** | `id 47859` (`segmented-tabs`), `id 46708` (`segmented-control`), `id 43122` (`segmented-control`) | Spring-driven gliding thumb (`stiffness: 420, damping: 32`) switching `Board | List`, `Month | Week | List`, `3D | Grid`, and `Password | Email Link` with crisp keyboard arrow-key support via Radix `Tabs`. |
| **Bento Grids & Metric Cards** | `id 47373` (`bento-grid`), `id 25311` (`stats-bento`) | Asymmetric spans (e.g., primary task feed spanning 2/3, announcements/meetings rail 1/3) mixing elevated opaque cream cards, one navy/teal anchor banner, and hairline dividers so every tile doesn't look stamped from the same cookie-cutter mold. |

---

## 4. Key Trade-Off Decided from Research
- **Zero new UI packages needed:** Our repo already ships `@radix-ui/react-dialog`, `popover`, `select`, `tabs`, `switch`, `tooltip`, `dropdown-menu`, `avatar`, `motion` v15, and `lucide-react`. We implement clean, lightweight, bespoke VEYRA optical components on top of these verified primitives rather than pasting external snippets or bloating the bundle.
