# Design change log v1.3 · Store Management Cockpit (Cape version)

Changes since v1.2. Prototype controls (control panel, hints, IA table, concepts drawer) and the Blueprint view are excluded. Bug fixes are not listed.
Tags: [Visual] = look and layout, [Interaction] = behaviour. MVP = MVP tier, End Vision = End Vision tier.

## Both versions
- [Visual] The Overview title carries a tag with the version (MVP or End Vision); the prototype view tag shows it too

## MVP Overview
- [Visual] Live now tiles show a line with the last 12 hours again
- [Visual] The green dot next to "Live" pulses (still when the user prefers reduced motion)
- [Visual] DoD and WoW are green when the change is good and red when it is bad; for Late orders, Prep time, PFR, Fail rate and Order issues a drop is good
- [Visual] Graph: the previous-period line is solid (it was dashed) and the hover tooltip no longer repeats the previous period
- [Interaction] Key metrics, the graph and Stores by priority share one time filter: changing one changes the other two, so periods are never compared by accident
- [Interaction] New switch next to Help shows or hides DoD and WoW on every tile (on by default); its tooltip explains what it does

## Stores by priority (MVP)
- [Visual] The black status dots next to store names are removed
- [Visual] The 4 live columns are set apart from the time-based columns by a divider; live column titles carry a green dot
- [Interaction] Hover or focus on the green dot shows "Live data: Last update" with the time
- [Visual] The "i" sits to the left of every column title; on live columns the green dot sits above it, centred on the title's first line
- [Visual] Column titles are aligned to the top
- [Interaction] The header row (title, search, filters) and the column titles stay together at the top while scrolling, with no gap between them
- [Interaction] When the list no longer fits the card width, the stores switch to the cards view on their own (no sideways scroll) and return to the list when there is room; the list button is disabled while this applies

## Stores cards view (both versions)
- [Visual] Each data point shows the value first and its label below, both in black; counts and notes stay grey
- [Visual] Values are larger and bold to give the card a hierarchy; labels wrap to two lines instead of being cut
- [Visual] Live data points carry the green dot with its tooltip in their box; the "i" shows in the web version (not on phones)

## Dividers
- [Visual] All dividers use the same thickness and colour
