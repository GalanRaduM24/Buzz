# Frontend audit: creator flow

12 December 2026, branch `hackstage_radu`. Checked live in Chrome at 1440, 768 and 375 px: channels, Overview, Posts, post detail, HitLab. Line numbers are for the fixed code unless marked "was".

**Result:** every bug on the list is fixed. `npm run lint` and `npm run build` pass, and so do all 29 browser tests (23 existing, 6 new). Automated WCAG A and AA checks (axe) find nothing on the creator screens at the three widths. No screen reader was used, so that check is still open.

## What hurt most, and is now fixed

| #   | Problem                                                                                                                                                                 | Where                                                                   | Fix                                                                                                                                          |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | **Posts was unreadable on phones and tablets.** The title column shrank to a few pixels and the page scrolled sideways.                                                 | `src/creator.css:841`                                                   | Cards stack: status, text, sentiment.                                                                                                        |
| 2   | **Phone tabs were three unlabelled icons**, and screen readers got links with no name. Found in this audit.                                                             | `src/creator.css:874` (was 803)                                         | Short text labels, which fit down to 320 px.                                                                                                 |
| 3   | **Posts loaded forever** when a creator had none, e.g. only `https://x.com/selly`.                                                                                      | `src/creator/Posts.tsx:73`                                              | Empty state that names the channels and offers "Add a channel" and "Check again".                                                            |
| 4   | **The old creator's overview appeared under new channels** if they changed during a refresh.                                                                            | `src/creator/store.ts:91`                                               | Replies to outdated requests are ignored. Clip tests of the previous creator are cleared too.                                                |
| 5   | **A failed call left the screen stuck.**                                                                                                                                | `src/creator/store.ts:108`, `:122`, `src/creator/HitLabSandbox.tsx:323` | Error message with "Try again". A failed refresh keeps the current overview; a failed clip test keeps the form.                              |
| 6   | **The profile name went back to "Northline" on reload**, and stayed "Northline" for anyone but Selly.                                                                   | `src/research/state.ts:35`, `:163`                                      | The name is kept for the session and follows the channels, unless the user typed their own.                                                  |
| 7   | **Video links, LinkedIn and netflix.com were accepted as channels.**                                                                                                    | `src/creator/mock.ts:126`                                               | The site must match exactly and the link must be a profile. The error says what to paste instead. `twitter.com` works.                       |
| 8   | **"Draft a pinned reply" and "Draft apology script" did nothing** beyond a "draft prepared" message.                                                                    | `src/creator/PostDetail.tsx:39`, `src/creator/api.ts:149`               | They open an editable text, labelled "Sample text · not posted anywhere", with a copy button. "Keep going" had nothing to do, so it is gone. |
| 9   | **Simulated data was not labelled where it mattered.** Posts and HitLab had no label, phones hid the Overview one, and "Private link sent to 4 followers" was not true. | creator screens                                                         | "Simulated data" and "Simulated prediction" at every width. Template overviews say "Sample analysis" instead of "LLM analysis".              |

Smaller fixes:

- Removing channels quickly could bring one back.
- Follower checkboxes were squashed to different sizes on phones.
- The HitLab verdict was squeezed beside the score on phones.
- Positive comments were printed in green because of a global `.positive` style.
- Waiting followers had too little contrast.
- In the views chart, X looked like TikTok and Twitch like Facebook. X and Twitch are now dashed, and two channels on one platform no longer draw the line twice.
- "Views per hour" is now written above the post chart.
- Each creator tab has its own page title.

## Debloat

There is no visible change: I compared the computed style of all 24,554 elements on 180 screens (7 widths) before and after the CSS clean-up. Hover and other interaction states were checked from the selectors, not by comparison. The fonts have identical glyphs, metrics and features.

| What                             |                Before |                 After |
| -------------------------------- | --------------------: | --------------------: |
| `src/styles.css`                 |           2,841 lines |           1,635 lines |
| `src/hitlab.css`                 |           7,903 lines |           7,861 lines |
| Built CSS                        |  164.1 kB (30.4 gzip) |  148.8 kB (27.5 gzip) |
| Font files, all eight            |              2,364 kB |                698 kB |
| Fonts loaded by the first screen |              1,557 kB |                460 kB |
| Main JS                          | 451.0 kB (148.8 gzip) | 454.6 kB (150.3 gzip) |
| Chart JS                         |              389.1 kB |              389.1 kB |

- **CSS:** 60 unreferenced classes plus `avatar`, `opportunity` and `today` are gone. `status-*` and `completed` look unused but are built from data, so they stay. `hitlab.css` held only 40 overridden values together with `styles.css`; its size comes from the older workspace, not from duplication.
- **Code:** removed `stories`, `momentumData`, the saved/context store and the unused `TextLink`.
- **Main JS grew by 3.6 kB** from the new states, link validation and drafts. About two thirds of it is React and Motion, so real savings need the decisions below.
- **Fonts** are the same files in WOFF2, with no new dependency.
- **Colours:** 11 repeated colours in `creator.css` are now tokens, with the same values.

## Still open, by priority

1. **The live "apologise" moment never happens in the demo.** The post stops at 44% negative (`src/creator/personas/selly.ts:392`) and the advice changes at 45%. Out of scope here; the value needs to be 45 or more. The apology draft works; I checked it by forcing the post to 47%.
2. **The production build has no demo login** (`src/auth/Auth.tsx:378`). A deployed link stops at sign-in. Out of scope here.
3. **Every creator except Selly gets the same overview text** (`src/creator/mock.ts:225`). Out of scope here. Present with Selly.
4. **The HitLab thumbnail comes from YouTube** (`src/creator/personas/selly.ts:692`), so it is missing offline. Use a local image you have the right to show.
5. **A request that never answers still shows loading.** Only failed calls are handled. The real `creatorApi` client should time out.
6. **Very small text.** `hitlab.css` sets 4–9 px sizes in about 480 places, and page eyebrows are 6 px on phones. Changing it is a visual redesign.
7. **Keyboard focus is not moved** when the page changes, so screen reader users are not told about the new page.

## Decisions for the team

| Decision                                                                                                                | Recommendation                                                                                                                                                                                             | Saves                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| **Remove the older music research workspace, including the Fan role** (`src/research/` except state, types and Profile) | **Yes, but first decide whether invited followers get a page built from the Fan screens** (`docs/TEAM_PLAN.md`, section 3). Until then, hide its links.                                                    | About 4,900 lines of TypeScript, 100 kB of JS, 6,700 of 10,400 CSS lines, and most of 4 MB of media |
| Remove only the Fan role                                                                                                | No. Decide it together with the row above.                                                                                                                                                                 | About 1,400 lines, 30 kB of JS and 2,300 CSS lines                                                  |
| Rewrite the music wording in welcome, sign-up, onboarding and profile                                                   | Yes, before the demo. A judge reads "Artist or label" and "music genre" before seeing a creator product.                                                                                                   | No size change                                                                                      |
| Use simulated comments about a real, named person (Selly)                                                               | Ask for consent or switch to an invented creator before anything is public. Posts shows made-up criticism about minors' safety under a real name; it is labelled now, but a screenshot can lose the label. | No size change                                                                                      |
| Replace Recharts with small SVG charts in the two creator screens and the simulation                                    | Later. It loads only when a chart is shown.                                                                                                                                                                | Up to 400 kB of JS                                                                                  |
| Raise the smallest text sizes                                                                                           | Yes for the creator screens, after the demo.                                                                                                                                                               | No size change                                                                                      |

## For teammates connecting a backend

- `src/creator/types.ts` and the existing signatures in `src/creator/api.ts` are unchanged. The only addition is `draftFor(post, action)`, next to `adviseFor`; an LLM can replace it.
- Reject the promise when a call fails. The UI shows the error and the retry.
- Failure cases are tested in `tests/creator.spec.ts`.
