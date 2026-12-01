# Design change log v1.1 · Store Management Cockpit (Cape version)

Changes since v1.0. Prototype controls (control panel, hints, expand button) and the Blueprint view are excluded.
Tags: [Visual] = look and layout, [Interaction] = behaviour.

## Overview
- [Visual] Page title pill reads "N stores open" (no green dot); "Live · updated" removed from the header
- [Visual] Live now description highlights the refresh cadence ("5 min") in green
- [Visual] Banner uses the branded (purple) tone for every message
- [Interaction] Banner does not react to hover on mobile
- [Visual] MVP: KPI tiles show value and label only (no deviation band, no "Target" line)
- [Visual] MVP: no deviation text, colour coding, status filters or Insights
- [Visual] Stores removed from the side navigation
- [Visual] Charts: sparklines in Live now tiles, bullet bars in the Stores ranking (Charts toggle)

## Insights
- [Visual] Flat divided rows instead of coloured cards; dividers run edge to edge
- [Visual] Row layout: soft status tag with time below, action button next to it, bold title, grey detail
- [Visual] Tags use soft status colours; on row hover the row takes the status colour and the tag turns solid
- [Visual] Action button: medium, secondary, grey; takes the status colour on hover; same width across rows
- [Interaction] "Dismiss" renamed "Review"
- [Interaction] Row hover also colours the button border (no double hover)

## Stores by priority
- [Interaction] List / Cards view toggle next to the edit button (Cape icons, tooltips, selected state)
- [Visual] Cards view: 3 columns, no table header, same card format as the mobile version, grey card on hover with bordered inner boxes
- [Visual] Edit / view toggle buttons share the same 36px size

## Store level view
- [Visual] Cape store page is the default; Legacy stays behind its own switch
- [Visual] Live orders: grey hover on clickable stages, Cape arrow aligned with the label (no animation)
- [Visual] "Idle / untracked pickers" label uses the same red token as its number and the same text style as the other labels
- [Visual] Needs attention: new box beside People right now, flat divided rows, divider under the title spanning the full width
- [Visual] People right now: progress bar in full branded colour; divider under the title aligned with Needs attention; scrollable list with more pickers
- [Visual] Shift performance: matching titles (Successful orders, Avg prep time, Time per order by hour); total next to "Avg prep time"
- [Visual] Shift performance range select matches the View order history button (40px, pill radius, same type, Cape chevron); button uses the Cape arrow icon
- [Visual] Picker team table: 24px radius, single border, alert rows keep the red marker without shadow

## Order history and Cancellations
- [Visual] Filters are 40px high and stretch to the container width
- [Visual] Cancellations: tabs (Pending return, Settled, All cancelled) replace the pill buttons
- [Visual] Dark mode: text, borders and rows follow the Cape tokens

## Mobile
- [Visual] Overview header: title left; Stores, filter and profile grouped on the right ("Stores" label instead of the count)
- [Visual] Banner: message on top; play/stop and dots left, "See details" always visible bottom right
- [Visual] Overview KPI tiles: sparklines aligned to the bottom of each card
- [Visual] Insights button keeps its red pill style with the count
- [Visual] Insights sheet: horizontal scroll, flat items separated by full-height vertical dividers, actions aligned at the bottom
- [Visual] Store level header: row 1 back + store name + Live time; row 2 stores open + notifications + profile; smaller back button with spacing
- [Visual] Shift performance: actions in one row under the title; KPI group dividers joined; no divider above the chart
- [Visual] No tables on mobile: Picker team, Order history and Cancellations rows become cards; no outer box around picker cards, no red marker block

## Detail drawers
- [Visual] Banner details: "Do it" buttons removed; suggested actions are informational

## Design system
- [Visual] All Cape view colours, spacing, radius and type use `--cp-*` tokens (Blueprint excluded)
- [Visual] Chart colours (sparklines, bullet bars, stage bar) use `--cp-chart-color-*` tokens
- [Visual] Cape icons everywhere (list, layout-block, arrow, AI, play, stop); no custom SVG icons
- [Visual] Cape `IconButton` / `Button` replace raw buttons; `Select` renders the Cape chevron
- [Visual] iPhone frame follows the theme tokens
- [Visual] Undefined tokens fixed; `var()` fallbacks removed
- [Visual] Known approximations: some values moved to the nearest token (6→8, 10→12, 22→24, 34→36 px); KPI numbers use the 2xlarge size
