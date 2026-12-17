# Changelog

Major changes on `main`, newest first, with the commit to go back to. To look at an older version without
changing anything: `git checkout <hash>`, then `npm install && npm run build && npm run preview`
(`git checkout main` returns). To undo a change on main for good: `git revert <hash>`.

| Commit | Date | Change |
| --- | --- | --- |
| `499881c` | 2026-12-17 | v2.2: industries rows fill on hover and the matching part rises in the photo; the works statement beside three drifting works photos. |
| `c3ee97f` | 2026-12-17 | v2.2: a click on the hero piece no longer opens the panel (drag works); compounds as chips that say what each goes into. |
| `9f73cc1` | 2026-12-17 | v2.2: "Four layers" builds a joint on a steel mandrel as you scroll, with a build log; section a quarter shorter. |
| `f2bce44` | 2026-12-17 | v2.1: Products menu as a solid panel that unrolls over a dimmed page; faster particle build. |
| `c5a70b5` | 2026-12-17 | v2.1: motion on by default for everyone; the footer Motion switch turns it off. |
| `84968c6` | 2026-12-17 | v2.1: steel-coloured flanges in the hero (neutral light), posters re-rendered. |
| `69d26a1` | 2026-12-17 | v2.1: photos open with the scroll (both ways) and drift; page-hero photos sink slower than the page. |
| `0a400cc` | 2026-12-17 | v2.1: industries band, huge words that slide and lean with scroll speed. |
| `c770f79` | 2026-12-17 | v2.1: products gallery that slides sideways as you scroll (swipe row on phones). |
| `3b46140` | 2026-12-17 | v2.1: hero family index with a timer line; bigger centred piece. |
| `12cfe0b` | 2026-12-17 | v2.1: Motion switch in the footer and a note for reduced-motion visitors. |
| `343597e` | 2026-12-17 | **v2** site-wide motion: headings rise word by word, photos unclip and drift (parallax), frosted glass nav that hides on the way down, progress line, rolling hover labels, lifting cards, blurred pop-in menu, glass drawer. |
| `8beeeea` | 2026-12-17 | **v2** hero: one big product at a time, built by a particle swarm ("agentic build") on every change of family; sharper models; turns and moves on by itself. |
| `378e7b9` | 2026-12-17 | **v1 baseline**: the site before the v2 overhaul (3D ring catalogue hero). `git checkout 378e7b9` to see it. |
| `1ce9529` | 2026-12-17 | Hero catalogue. The mouse-only joint is replaced by a ring of six light 3D models, one per product family, that steps to the next family every four seconds, turns with scroll and flicks with drag or swipe. Tap, Enter or "Open the family" slides in a side drawer with the family's photo and every product. Family names decode into place; pause button. |
| `f730546` | 2026-12-17 | Home redesign. A dark "studio" hero: a 3D double-arch joint whose rubber bends and squashes under the pointer and springs back, live movement readouts, the SHAKTI word stretching behind it. An "inside the joint" cutaway pinned over four screens of scroll, its layers parting step by step. Site-wide: carbon dark palette, JetBrains Mono labels, a nav that turns light over dark sections, a pointer ring that stretches like rubber, magnetic buttons, page-to-page transitions. |
| `6a671e0` | 2026-12-17 | The approved site before the redesign: 56 pages, light design, taste-skill gate PASS. |

Checks after `f730546`: all 56 pages at 1440 x 900 and 390 x 844 with no sideways scroll, spills or console and CSP
errors; 4,873 internal links, 0 broken; npm audit 0 vulnerabilities. The taste-skill finish gate was not re-run:
the redesign deliberately goes past the kit's product rules (a dark studio, 3D and pointer effects) at the
brief's request.

Checks after `1ce9529`: 56 pages at 1440 x 900 and 390 x 844, 0 findings; 4,931 internal links, 0 broken; strict CSP kept.

Checks after `499881c`: 56 pages at 1440 x 900, 1024 x 768, 768 x 1024 and 390 x 844, 0 findings; 4,942 internal links, 0 broken.
