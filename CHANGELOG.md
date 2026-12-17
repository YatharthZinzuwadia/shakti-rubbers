# Changelog

Major changes on `main`, newest first, with the commit to go back to. To look at an older version without
changing anything: `git checkout <hash>`, then `npm install && npm run build && npm run preview`
(`git checkout main` returns). To undo a change on main for good: `git revert <hash>`.

| Commit | Date | Change |
| --- | --- | --- |
| `f730546` | 2026-12-17 | Home redesign. A dark "studio" hero: a 3D double-arch joint whose rubber bends and squashes under the pointer and springs back, live movement readouts, the SHAKTI word stretching behind it. An "inside the joint" cutaway pinned over four screens of scroll, its layers parting step by step. Site-wide: carbon dark palette, JetBrains Mono labels, a nav that turns light over dark sections, a pointer ring that stretches like rubber, magnetic buttons, page-to-page transitions. |
| `6a671e0` | 2026-12-17 | The approved site before the redesign: 56 pages, light design, taste-skill gate PASS. |

Checks after `f730546`: all 56 pages at 1440 x 900 and 390 x 844 with no sideways scroll, spills or console and CSP
errors; 4,873 internal links, 0 broken; npm audit 0 vulnerabilities. The taste-skill finish gate was not re-run:
the redesign deliberately goes past the kit's product rules (a dark studio, 3D and pointer effects) at the
brief's request.
