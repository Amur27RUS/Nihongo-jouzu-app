# Nihongo jouzu web design

## Intent

Learners use short sessions, often one-handed. Give the Japanese word or stroke the most space, put the next action within thumb reach and keep its location stable. Use the cat and seigaiha waves on introductions and results. Keep answer choices and the writing pad quiet.

## Foundations

Use the theme variables in `src/styles/base.css` and shared rules in `src/styles/interface.css`. The table records the current palette. Reference variables in new styles so both themes stay aligned.

| Role | Token | Light | Dark |
| --- | --- | --- | --- |
| Page | `--bg` | #ffffff | #14172a |
| Main text | `--ink` | #1d2238 | #eef0f8 |
| Selection and action | `--accent` | #4655d4 | #7d89f0 |

- Pair action fills with `--accent-ink`. Use `--paper` for quiet surfaces and `--quiet` for supporting text. Check actual composited contrast over glass in each theme.
- Use `--font-ui` (Nunito) for controls and `--font-jp` (M PLUS Rounded 1c) for Japanese. Mark Japanese samples with `lang="ja"`. Translate visible and accessible labels in Russian, English and Japanese through `src/i18n.js`.
- Use a 4 px spacing grid, 16 px page gutters and a 560 px content cap. Allow the reading to wrap below the word on narrow phones. Keep a minimum 44 × 44 px hit area via `--tap-size`, including icon buttons.
- Keep the bottom navigation in the app's flex column outside the scrolling screen. The root handles the bottom safe area. Reserve room for images, translated labels and glass layers during loading. Check the first paint with an empty cache.

## Components and feedback

- Reuse `kanjiGrid(group)` in both the catalog and the unit. Use five columns, 16 px tile corners and 8 px gaps. At 350 px or below use 14 px corners and 6 px gaps. Show six progress segments, a check for mastery and an accessible count. Open the same flashcard for a new session, continuation or review.
- Keep the flip target stationary while the faces turn. Support tap, drag and keyboard. Give dialogs an accessible title, move focus inside, close on Escape and return focus to the trigger.
- Keep lesson content stationary when feedback appears. Leave 12 px above Check. Show feedback beside the next action in the same row and let long corrections scroll separately. Only handwriting reserves a separate row for stroke guidance. Animate progress using scale from the left. Never rely on color alone for success or error.
- Place four 48 px tall icon buttons directly on the page background. Give only the current tab a flat pill, a filled or heavier icon and `aria-current="page"`. Localize each title and accessible name. Preview the selection while dragging and commit on release.
- Use Moerat’s `GlassSegmented` in radio mode for language and theme (`aria-checked`) and in tabs mode for lesson sections (`aria-selected`). Use the shared `GlassSwitch` rows in profile and lesson settings. Keep the solid fallback and click targets. Avoid separate glass layers over dense text.
- Open profile settings in a native dialog. Scale the inner panel from the gear’s center unless motion is reduced. Move each popup’s surface and labels together. Use static highlights and visible edges in dark mode. Keep the profile scroll position and restore focus on close. Use `GlassSelect` for the source lesson and `GlassMenu` for backup and reset. Mount both popups inside the dialog. Render settings as solid DOM controls outside `GlassScene`. Limit capture to `#studyViews`, use the flat navigation drag handler for preference segments and pause guest motion under the dialog.
- Use `--motion-quick` (150 ms) for state changes and `--motion-enter` (250 ms) with `--motion-out` and `--motion-step` (8 px) for short entrances. Prefer opacity and transforms. In reduced motion, show the final state directly.

- The guest profile fills the available viewport above the tabs. Keep the seigaiha background full bleed, the parcel hit area stationary and the auth actions reachable on short screens. Guests and signed-in learners use the same gear in the upper right to open preferences. Keep activity and achievements with the identity card. Use static artwork behind the avatar. Keep the open palette and its card above the XP chart. Show seven local calendar days and their combined XP. Build the 20-week grid only on demand. Put sync and sign-out inside settings. Decode both faces before blending Tosya’s expressions. Use the shared turntable for drag, tap and keyboard input. Respect reduced motion and suspend ambient effects when hidden.

## Verification

After rebuilding, run the relevant checks with Chrome and `playwright-core` available to Node. Use isolated test data.

| Command | Coverage |
| --- | --- |
| `node tools/design.browser.cjs` | Cold load at 320, 390 and 1440 px, flashcard geometry, translations, keyboard, reduced motion and lesson progress |
| `node tools/guest.browser.cjs` | Guest profile, spinning parcel, settings, registration and login entry |
| `npm run perf:settings` | Settings and submenu timings, background work and canvas count |
| `node tools/glass.browser.cjs` | Responsive layout, drag and fallback controls |
| `node tools/kanji.browser.cjs` | Handwriting flow |
| `node tools/lessons.browser.cjs` | Course traversal, retry and completion |

For loading regressions, set `DEBUG_LAYOUT` to an existing temporary directory to save startup frames and log shift sources. The test sums unexpected layout shifts during its run. This diagnostic differs from field CLS. Review the affected UI in light and dark themes, including long labels, empty content and a returning learner.

## Skill sources

The local guides in `.agents/skills/` are project references. Preserve the upstream licenses and review changes before updating these pinned revisions.

- [better-ui](https://github.com/jakubkrehel/skills/tree/2c72762dbc0c87b787ee4ec3e8c9de2579e57c5a/skills/better-ui)
- [interface-design](https://github.com/Dammyjay93/interface-design/tree/2f9be3206855bcb2d1d0af262c8bae25cba6658d/.claude/skills/interface-design)
- [fixing-accessibility](https://github.com/ibelick/skills/tree/301548b627b2415413756e85203f1cd1d47b77b4/skills/fixing-accessibility)
- [transitions-polish](https://github.com/Jakubantalik/transitions.dev/tree/b5a62e101c4dab56a63be5fd7839378131ebbeb7/skills/transitions-polish)
- [fix-layout-shift](https://github.com/emilkowalski/skills/tree/82d613b20ae1ef6e8c1951232d8f8edabf784f95/skills/fix-layout-shift)
