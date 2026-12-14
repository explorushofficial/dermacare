# Dermacare Design Tokens & UI Specification

Extracted directly from `src/app/globals.css`, `src/app/layout.tsx`, `src/components/public/*`, `src/components/layout/*`, `src/components/dashboard/*`, and `src/components/ui/*`.

> **Preservation rule:** All Phase 1–6 screens (Patient Portal, Doctor Skin Journey, Routine Builder, Drop-off Radar, Central Patient Profile) must use **only** these tokens and patterns. Do not introduce new palettes, fonts, CSS gradients, or unrelated UI library aesthetics.

---

## 1. Typography

* **Sans-Serif Family (`--font-sans`):** `"Plus Jakarta Sans", system-ui, -apple-system, sans-serif`
  * Self-hosted via `@fontsource/plus-jakarta-sans`: weights `400`, `500`, `600`, `700`.
* **Monospace Family (`--font-mono`):** `"JetBrains Mono", ui-monospace, monospace`
  * Self-hosted via `@fontsource/jetbrains-mono`: weights `400`, `500`, `600`. Used for patient codes (`PT-2026-...`), step numbers, keyboard shortcuts, and registration/GST numbers.
* **Base Document Style (`html, body`):** `font-size: 14px; line-height: 1.5; -webkit-font-smoothing: antialiased;`
* **Numeric Alignment:** `.tabular-nums` (`font-variant-numeric: tabular-nums`) on KPI figures, time slots, rupee fees, and table numbers.

### Heading & Text Scale
| Element | Classes Observed |
|---|---|
| Public Hero H1 | `text-[36px] sm:text-[46px] lg:text-[52px] font-semibold leading-[1.12] tracking-tight` |
| Public Page H1 | `text-[32px] sm:text-[38px]` (About: `sm:text-[40px]`) `font-semibold tracking-tight` |
| Dashboard H1 | `text-[22px] sm:text-[26px] font-semibold tracking-tight` |
| Section H2 (Public) | `text-[28px] sm:text-[32px] font-semibold tracking-tight` (Testimonials: `text-[24px] sm:text-[28px]`) |
| Card / Section H2 (Clinic) | `text-base` (`16px`) or `text-lg` (`18px`) `font-semibold` |
| Card H3 | `text-[15.5px]` to `text-[17px] font-semibold` |
| KPI Value | `text-[28px] font-semibold leading-tight tracking-tight tabular-nums` |
| Lead / Body Copy | `text-[16px] sm:text-[17px] leading-relaxed` (hero), `text-[14px]`–`text-[15px]` (body), `text-[13px]`–`text-[13.5px]` (cards/lists/tables) |
| Eyebrow / Section Kicker | `text-xs font-semibold uppercase tracking-wider text-[#1F4D3A]` (on dark green: `text-[#A9C3B0]`) |
| Captions / Micro-labels | `text-xs` (`12px`), `text-[11px]`–`text-[11.5px]` |

---

## 2. Color Palette

### CSS Custom Properties (`src/app/globals.css`)
| Token | Hex / Value | Usage |
|---|---|---|
| `--bg` | `#FAF8F4` | Warm off-white / beige page canvas |
| `--surface` | `#FFFFFF` | Primary card, modal, navbar/topbar, and panel surface |
| `--surface-muted` | `#F3F1EC` | Secondary warm surface, subtle dividers, hover fills |
| `--border` | `#E6E2D9` | Default borders on cards, inputs, headers, sidebars |
| `--text` | `#1F2421` | Deep charcoal primary text (also dark footer background) |
| `--text-muted` | `#5E6661` | Secondary/helper/metadata text |
| `--primary` | `#1F4D3A` | Deep forest green primary actions, active focus, dark feature bands |
| `--primary-hover` | `#183D2E` | Hover state for primary buttons |
| `--primary-soft` | `#E3EEE8` | Soft green tint for active sidebar items, badges, icon tiles |
| `--secondary` | `#A9C3B0` | Soft sage green hover borders, accent fills, dark-bg subtext |
| `--accent` | `#3E8E8A` | Muted teal for online consultation indicators and secondary chart accents |
| `--warning` | `#C98A1B` | Amber warning accent |
| `--warning-soft` | `#FBF3E2` | Pending / warning pill surface |
| `--danger` | `#B04A4A` | Muted red error / allergy / overdue accent |
| `--danger-soft` | `#F8EAEA` | Danger / allergy / error pill surface |
| `--success` | `#2F7D5B` | Positive confirmation accent |
| `--success-soft` | `#E5F3EC` | Verified / completed / connected pill surface |

### Extended Semantic Status Variants (`src/components/ui/StatusBadge.tsx`)
| Status | Background | Text | Border |
|---|---|---|---|
| `Pending` / `pending` | `#FBF3E2` | `#9A670E` | `#EED6A1` |
| `Confirmed` | `#E2F1F0` | `#286865` | `#BBDAD8` |
| `Checked In` | `#E9F0EB` | `#2B5842` | `#C5D8CB` |
| `In Consultation` | `#1F4D3A` | `#FFFFFF` | `#1F4D3A` |
| `Completed` / `done` / `verified` / `Connected` | `#E5F3EC` | `#236247` | `#BBE0CD` |
| `Cancelled` / `cancelled` / `overdue` | `#F8EAEA` | `#8F3737` | `#E4BFBF` |
| `No Show` | `#F3ECEC` | `#6B4A4A` | `#D8C5C5` |
| `Not connected` | `#F3F1EC` | `#5E6661` | `#E6E2D9` |

### Gradients
* **None defined.** Dermacare uses crisp solid surfaces (`#FAF8F4`, `#FFFFFF`, `#F3F1EC`, `#1F4D3A`, `#1F2421`) and subtle translucent overlays (`bg-[#FAF8F4]/95 backdrop-blur-md`, `bg-[#1F2421]/45 backdrop-blur-[2px]`, `bg-white/8`).

---

## 3. Radii, Shadows & Spacing

* **Border Radii:**
  * `--radius-sm`: `6px` (keyboard shortcut badges)
  * `--radius-md`: `10px` (`rounded-[10px]` — buttons, inputs, sidebar items, icon containers)
  * `--radius-lg`: `14px` (`rounded-[14px]` — standard cards, drawers, modals); `rounded-[16px]` / `rounded-[18px]` on featured hero/auth/form frames; `rounded-full` on status pills
* **Shadows:**
  * `.shadow-card` (`--shadow-sm`): `0 1px 2px rgba(31, 36, 33, 0.06)`
  * `.shadow-elevated` (`--shadow-md`): `0 4px 14px rgba(31, 36, 33, 0.08)`
* **Layout & Container Widths:**
  * Public site max width: `max-w-[1280px] mx-auto px-4 sm:px-6` (detail/FAQ pages: `max-w-[960px]`)
  * Public section rhythm: `py-12 sm:py-16` to `py-16 sm:py-20`
  * Clinic workspace max width: `max-w-[1440px] mx-auto` inside `px-4 py-6 sm:px-6`
  * Clinic sidebar width: `264px` expanded / `72px` collapsed (`lg:` breakpoint)
* **Breakpoints:** Tailwind CSS v4 defaults (`sm: 640px`, `md: 768px`, `lg: 1024px`, `xl: 1280px`).

---

## 4. Component Patterns

* **Primary Button:** `rounded-[10px] bg-[#1F4D3A] px-4 py-2` (or `px-5 py-2.5` / `py-3` on public CTAs) `text-sm font-semibold text-white shadow-card transition-colors hover:bg-[#183D2E]`
* **Secondary Button:** `rounded-[10px] border border-[#E6E2D9] bg-white` (or `bg-[#FAF8F4]`) `px-4 py-2 text-sm font-medium text-[#1F2421] transition-colors hover:border-[#A9C3B0] hover:bg-[#F3F1EC]`
* **Soft Action Button:** `rounded-[8px] border border-[#1F4D3A]/20 bg-[#E3EEE8] px-2.5 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#1F4D3A] hover:text-white`
* **Card:** `rounded-[14px] border border-[#E6E2D9] bg-white p-5` (or `p-6`) `shadow-card` (hoverable cards add `transition-all duration-150 hover:border-[#A9C3B0] hover:shadow-elevated`)
* **Input / Select:** `h-9` (clinic) or `h-10` (public) `w-full rounded-[10px] border border-[#E6E2D9] bg-[#FAF8F4] px-3 text-sm text-[#1F2421] placeholder:text-[#5E6661] focus:border-[#1F4D3A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1F4D3A]/15`
* **Status Badge:** `inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium` with a `6px` dot (`h-1.5 w-1.5 rounded-full bg-current opacity-80`) + explicit text label (and icon where appropriate, e.g. `BadgeCheck`, `AlertTriangle`).

---

## 5. Motion Patterns

* **Engine:** CSS transitions only (no Framer Motion or GSAP installed).
* **Observed transitions:** `transition-colors`, `transition-all duration-150`, `transition-transform` (`group-hover:translate-x-0.5`, `rotate-180` on FAQ accordion chevrons).
* **Accessibility guard (`src/app/globals.css`):**
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }
  ```

---

## 6. Proposed Palette-Derived Additions (Awaiting Phase 0 Approval)

Existing tokens already cover `primary`, `secondary`, `accent`, `success`, `warning`, and `danger` plus soft variants. Only two minor semantic mappings are needed for Phase 1–4 statuses:
1. **`draft` / `archived` / `paused` (`onHold`) status pill:** Reuse muted warm token `--surface-muted` (`#F3F1EC`) with `--text-muted` (`#5E6661`) and `--border` (`#E6E2D9`), paired with explicit text + icon (`FileEdit` / `Archive` / `PauseCircle`).
2. **Chart / Progress Ring track:** `--border` (`#E6E2D9`) track with `--primary` (`#1F4D3A`) fill and `--secondary` (`#A9C3B0`) secondary series.
