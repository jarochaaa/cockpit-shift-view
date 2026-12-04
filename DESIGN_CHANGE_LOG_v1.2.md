# Design change log v1.2 · Store Management Cockpit (Cape version)

Changes since v1.1. Prototype controls (control panel, hints, IA table, concepts drawer) and the Blueprint view are excluded. Bug fixes are not listed.
Tags: [Visual] = look and layout, [Interaction] = behaviour. MVP = MVP tier, End Vision = End Vision tier.

## MVP Overview (rebuilt to the product sheet)
- [Visual] New structure: Live now, Key metrics next to one metric graph, Stores by priority
- [Visual] Live now: four tiles (Late orders, Unassigned orders, Orders in progress with orders on hold, Idle / active pickers)
- [Visual] Key metrics: nine tiles in this order: Successful orders and units, Prep time, Assignment time, Seamless order rate, PFR, Order issues, Fail rate, UTR, Average basket size
- [Visual] Rate tiles show the count with its denominator (x of y orders)
- [Interaction] Prep time: hover / focus on the value shows the breakdown (assignment, picking, packing)
- [Interaction] Order issues: hover / focus on the value shows the top refunded SKU
- [Visual] DoD and WoW on every tile: stacked on the right with dividers
- [Visual] Container width 1100 to 1700px: DoD and WoW move to a strip along the bottom of each tile, side by side
- [Interaction] DoD and WoW only show while the time filter is Today
- [Interaction] Hover / focus anywhere on a tile highlights the whole tile
- [Visual] Metric graph sits beside Key metrics; it moves below at 1100px container width or less
- [Interaction] Graph metric dropdown: Successful orders (default), Prep time, Dispatch time, Putaway offline time, UTR, PFR
- [Visual] Graph: bars with a dashed line for the previous period (previous day; previous week in the weekly view)
- [Visual] Graph: Prep time stacked by stage (assignment, picking, packing); PFR on a light track
- [Interaction] Graph: hover / focus on a bar dims the others and shows a tooltip with the value and the previous period
- [Visual] Graph scale follows the time filter: hourly, 10-minute slots for the last hour, daily for the week; "Now" marker only while the period is running
- [Interaction] Time filter inside each of Key metrics, the graph and Stores by priority: Today, Yesterday, 24 hours, 12 hours, 6 hours, Last hour, This week
- [Interaction] Each card keeps its own time filter; the time select is no longer in the page header
- [Visual] Stores by priority: 13 columns, one per tile, same order (Average basket size last)
- [Interaction] Stores by priority: live columns always show the current state; the other columns follow the card's time filter
- [Visual] Info popovers show Definition, Formula and Updated only
- [Visual] No Alerts panel in MVP
- [Visual] Dropdowns use the pill select style (Cape chevron)

## Overview (both versions)
- [Visual] "Insights" renamed "Alerts" across the Overview
- [Visual] Alerts keep the danger colour for the title and the closed panel
- [Visual] Page header: controls aligned to the right
- [Visual] Live now: six KPIs; 6 per row on wide screens, 3 per row up to 1640px container width, 2 per row on phones
- [Visual] Forecast banner has a fixed height with or without hover
- [Interaction] Alerts open a details modal (context, analysis, suggestions); informative only
- [Interaction] Alert suggestions limited to: call, raise a Jira ticket, contact other stores, or no action
- [Visual] Stores head: search aligned left; filters, list / cards toggle and edit grouped on the right
- [Visual] Needs attention: red title; lists scroll down to the box border; shared height with People right now

## End Vision Overview
- [Interaction] Alerts are proactive: grouped Today / Previous days, three states (Critical now, Trending, Recovered), rows open the country or store
- [Interaction] Informational alerts can be shown or hidden through an edit control
- [Interaction] Banner: Edit context drawer to show, hide, edit and add items; calendar-based items labelled "Forecast"
- [Interaction] Date control (Today, Yesterday, Last 7 days, custom) and time window in Country performance (Today, 1h, 6h, 12h, 24h)
- [Interaction] History drawer: 30 / 60 day trend per KPI and Struggle windows heatmap
- [Interaction] Targets panel: targets and alert thresholds per country
- [Visual] Orders & Units and Pickers charts in the Overview, hours 6 to 23, with "Now" marker
- [Visual] Counts shown next to rates, with Definition, Formula, Target, Source and Updated in the "i" layer
- [Interaction] Stores by priority: sorting, multi-filter and cluster selection
- [Interaction] Priority KPIs from the MVP available as data points you can turn on and off: Seamless order rate, Order issues, Idle / active pickers, UTR (active / idle time); defaults unchanged
- [Visual] Metric graph card between the charts and Stores by priority (same card as the MVP: metric dropdown, bars with previous-period line, own time filter)
- [Interaction] Time window in Country performance adds Yesterday
- [Interaction] Stores by priority has its own time filter (Last hour by default, which keeps every column as it is); Successful orders, Prep time, Assignment time, Seamless order rate, PFR, Fail rate and UTR follow it, the other columns show the current state
- [Interaction] Hover or focus anywhere on a tile highlights the whole tile (all tiles of the Overview)

## Stores by priority (both versions)
- [Visual] nSFR as a column and data point; country nSFR is the order-weighted average of its stores
- [Visual] Cards view: data points in 3 columns when the card is wide (a lone last point takes the full row), 2 columns when it is narrower and on phones

## Copy
- [Visual] Banner, Alerts and Cancellation copy rewritten in neutral wording; no "Acknowledge"
- [Visual] Store drawer shows contact details when no action is needed
