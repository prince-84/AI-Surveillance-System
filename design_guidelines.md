# AI Surveillance System - Design Guidelines

## Design Approach
**System-Based Approach:** Drawing from Material Design principles with inspiration from Linear's clean data presentation and modern security dashboards (DataDog, Grafana). Focus on information clarity, data hierarchy, and efficient workflows for security analysis.

## Core Design Principles
1. **Data First:** Clear visual hierarchy prioritizing critical information (events, timestamps, detections)
2. **Efficiency:** Minimize clicks to access key functions (upload, view events, generate reports)
3. **Professional Trust:** Clean, authoritative aesthetic appropriate for security/surveillance context

## Typography System

**Font Stack:**
- Primary: Inter (from Google Fonts) - excellent readability for data-dense interfaces
- Monospace: JetBrains Mono - for timestamps, IDs, technical data

**Hierarchy:**
- Page Titles: text-3xl font-bold
- Section Headers: text-xl font-semibold
- Card Titles: text-lg font-medium
- Body Text: text-base font-normal
- Data Labels: text-sm font-medium
- Timestamps/Metadata: text-xs font-mono

## Layout System

**Spacing Primitives:** Use Tailwind units: 2, 4, 6, 8, 12, 16
- Component padding: p-6 or p-8
- Section margins: mb-8 or mb-12
- Card gaps: gap-6
- Form field spacing: space-y-4

**Grid Structure:**
- Dashboard layout: Sidebar (w-64) + Main content (flex-1)
- Video grid: grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6
- Events list: Single column with dividers
- Report layout: max-w-4xl mx-auto

## Component Library

### Navigation
**Sidebar Navigation:**
- Fixed left sidebar (w-64, h-screen)
- Logo/brand at top (p-6)
- Navigation items with icons (px-4 py-3, rounded-lg)
- Icons: Heroicons (outline style)
- Active state: font-semibold with indicator

### Upload Interface
**Video Upload Card:**
- Prominent dropzone: min-h-64, border-2 border-dashed, rounded-xl
- Center-aligned upload icon (w-16 h-16) and instructions
- File type indicator: "MP4, RTSP supported" (text-sm)
- Upload button: px-6 py-3 rounded-lg font-semibold

### Video Cards (Processed List)
**Grid Card Structure:**
- Video thumbnail: aspect-video, rounded-lg, overflow-hidden
- Title overlay: absolute bottom-0, backdrop-blur-md, p-4
- Metadata row: flex justify-between items-center, text-sm, mt-3
- Status badge: px-3 py-1 rounded-full text-xs font-medium
- Action buttons: Icon buttons (w-8 h-8)

### Events Timeline
**Event Item Layout:**
- Timeline connector: Left border (border-l-2), with circular nodes (w-3 h-3 rounded-full)
- Event card: pl-8, py-4, border-b last:border-b-0
- Header: flex justify-between items-start
- Event type badge: rounded-md px-2 py-1 text-xs font-semibold
- Timestamp: font-mono text-sm
- Description: text-sm, mt-2
- Detection details: Compact data grid (grid-cols-2 gap-x-4 gap-y-2, text-sm, mt-3)

**Filters Bar:**
- Sticky top position
- Horizontal filter chips: flex gap-2, px-3 py-2 rounded-full
- Date range picker: Inline, compact design

### Report Viewer
**Report Layout:**
- Header card: Video title, analysis date, total events (p-8, rounded-xl, mb-6)
- Summary section: prose max-w-none (for Gemini text)
- Statistics grid: grid-cols-2 md:grid-cols-4 gap-4
- Stat card: p-6 rounded-lg, text-center
  - Large number: text-4xl font-bold
  - Label: text-sm, mt-2
- Event breakdown: Timeline-style list with severity indicators
- Export button: Fixed bottom-right (or top-right), rounded-full with shadow

### Data Display Components
**Tables (for detailed data):**
- Rounded-lg overflow-hidden
- Headers: px-4 py-3 text-left text-xs font-semibold uppercase
- Rows: px-4 py-4 border-b hover state
- Alternating row treatment for readability

**Empty States:**
- Center-aligned, py-16
- Icon (w-20 h-20, opacity-40)
- Heading: text-lg font-semibold, mt-4
- Description: text-sm, mt-2, max-w-md

### Buttons & Controls
**Primary Actions:** px-6 py-3 rounded-lg font-semibold shadow-sm
**Secondary Actions:** px-4 py-2 rounded-md font-medium border
**Icon Buttons:** w-10 h-10 rounded-lg flex items-center justify-center
**Blurred Buttons (on images):** backdrop-blur-md bg-white/10

### Forms
**Input Fields:**
- Label: text-sm font-medium mb-2 block
- Input: px-4 py-2.5 rounded-lg border w-full
- Focus: ring-2 ring-offset-2
- Helper text: text-xs mt-1.5

## Page-Specific Layouts

### Dashboard/Home
- Welcome header with upload CTA
- Recent uploads grid (3 columns)
- Quick stats overview (Events today, Videos processed)

### Upload Page
- Centered upload dropzone (max-w-2xl mx-auto)
- Instructions list below
- Recent uploads section

### Events Page
- Filters bar (sticky)
- Timeline layout (single column, max-w-4xl mx-auto)
- Infinite scroll or pagination
- Export events button (top-right)

### Report Page
- Full-width header card
- Content max-w-4xl mx-auto
- Side-by-side stats grid
- Expandable event details

## Icons
**Library:** Heroicons (via CDN)
**Usage:**
- Upload: ArrowUpTrayIcon
- Video: VideoCameraIcon
- Events: BellAlertIcon
- Report: DocumentTextIcon
- Person detected: UserIcon
- Object: CubeIcon
- Filter: FunnelIcon
- Download: ArrowDownTrayIcon

## Spacing & Rhythm
**Vertical Rhythm:**
- Page padding: py-8 px-6
- Section spacing: mb-12
- Card spacing: gap-6
- List items: py-4

**Responsive Breakpoints:**
- Mobile: Single column, full-width cards
- Tablet (md:): 2-column grids, visible sidebar
- Desktop (lg:): 3-column grids, expanded layouts

## Images
**Video Thumbnails:** Auto-generated from first frame or middle frame of processed video
**Empty States:** Simple iconography (Heroicons), no complex illustrations
**No hero image** - This is a functional application, not marketing