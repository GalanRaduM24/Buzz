# Component analysis, second pass

> **Applied on 12 December 2026.** The tables below describe the app before the change. “Where do you post?” was left as it is, apart from real app icons.

Done on 12 Dec 2026, on the app after the page cleanup. It replaces the first analysis.

Each component is judged by one question: does it help one of the four steps (connect, understand, test, compare)?

- KEEP: stays.
- TRIM: stays, with less in it.
- REDESIGN: same purpose, other form or place.
- DELETE: goes.
- FIX: the content is wrong.

Totals: 9 keep, 14 trim, 15 redesign, 16 delete, 4 fix.

## Where the app stands against the four steps

| Step | Today | Missing |
|---|---|---|
| 1. Connect | Works, two clicks | One click |
| 2. Understand | Biography, audience, press topics, chart, conclusion, tips | Overall sentiment; what viewers love, what annoys them, what they ask for; viewer comments. Overview quotes none. |
| 3. Test an idea | Takes a clip link | Idea text, thumbnail, and any link to step 2 |
| 4. Compare | Nothing | The whole page |

The data for step 2 already exists. Every post in the demo has comment themes with a share, a sentiment and a sample comment (`themes` in `src/creator/types.ts`). Overview does not use them.

## Target layout

![Target layout](components/10-target-layout.jpg)

This is a sketch of order and content, not a new visual style. Colours, serif titles, cards and post rows stay as they are. The 73% is the average of the five demo posts, weighted by their number of comments.

## Fix first

| # | Problem | Where | Fix |
|---|---|---|---|
| 1 | HitLab gives every clip except the built-in example the same audience, quotes, moments and tips. Tested with "Cook with my grandma" and "I quit YouTube": only the title, the numbers and the verdict (one of two texts) changed. | `mockSandbox` in `src/creator/mock.ts`, `sellySandboxAudience` in `src/creator/personas/selly.ts` | Prepare three believable versions of one idea with different results. Step 4 cannot be shown without this. |
| 2 | The built-in example ignores the title you type. | `sellyPilotPrediction` in `selly.ts` | Use the typed title. |
| 3 | "Plan follow-up in HitLab" on a post opens the old example, or the last result, and says nothing about the post. | `src/creator/PostDetail.tsx` | Fill in the idea from the post's main request. |
| 4 | Comments do not match their post: the festival post shows comments about the polygraph show. | `sellyComments` in `selly.ts`, `makeComment` in `mock.ts` | A short comment list per post. Step 2 needs this as proof. |
| 5 | Audience bars are drawn at double length: 38% fills 76%. | `s.share * 2` in `src/creator/Overview.tsx` | Draw the real share. |
| 6 | A score of 88 has a red ring. | `.cr-score` in `src/creator.css` | Colour by score. |

## Size and text

| Screen | Height, desktop | Height, phone | Words | Words under 12 px |
|---|---|---|---|---|
| Overview | 2213 px | 4687 px | 912 | 62% |
| HitLab result | 2539 px | 5127 px | 944 | 50% |
| Posts | 927 px | 1361 px | 221 | 80% |
| Post detail | 997 px | 1765 px | 306 | 34% |
| Welcome | 900 px | 844 px | 102 | 83% |

Cut words first; that makes room for text of 12 to 14 px. Do not hide explanations behind clicks: shorten them to one sentence.

## Welcome

`src/auth/Auth.tsx`

![Welcome](components/1-welcome.jpg)

| # | Verdict | Component | How |
|---|---|---|---|
| 1 | REDESIGN | Record and album art | Sells a music app. Show one real HitLab result instead: an idea, its score and who may object. |
| 2 | TRIM | Two headlines | Both sides have a slogan, and both are about listening. Keep one: "Test it before the world sees it." |
| 3 | DELETE | Tiny slogans | "Music deserves a real first impression" and four more lines at 7-8 px. Nobody can read them. |
| 4 | KEEP | Create account, sign in | Clear and large. |
| 5 | REDESIGN | Try the demo | The button you will use on stage is the smallest. Make it full width. It is also missing from the production build. |

## Step 1: Connect

`src/creator/ChannelSetup.tsx`

![Step 1: Connect](components/2-channels.jpg)

| # | Verdict | Component | How |
|---|---|---|---|
| 1 | DELETE | "Step 1 of 1" | One step is not a step. |
| 2 | TRIM | Intro text | One sentence: "We only read public profiles and posts." Then the note at the bottom can go. |
| 3 | REDESIGN | Platform buttons | A pasted link already names its platform. Show them only when someone types a bare @name. |
| 4 | REDESIGN | Link field | You promise one link, one click. Today it is two: Add, then Analyse. Put Analyse beside the field, and make "Add another" optional. |
| 5 | KEEP | Channel list | Good: platform, name, followers, remove. |

## Step 2: Understand

`src/creator/Overview.tsx`

![Step 2: Understand](components/3-overview.jpg)

| # | Verdict | Component | How |
|---|---|---|---|
| 1 | DELETE | "01 / Overview" | The active tab already says it. |
| 2 | TRIM | Channels button | Also in the profile menu now. Keep only Refresh here. |
| 3 | TRIM | Biography | 117 words telling you who you are. Keep the first sentence and the sources. |
| 4 | TRIM | Tags | Keep the three channel chips. The five topic tags repeat the biography. |
| 5 | TRIM | Main audience | Keep: step 3 needs these groups. Fix the bars: 38% is drawn at 76%. One line of text each. |
| 6 | TRIM | High growth potential | Put both in the list above, with growth as the main number. No second bar colour or plant icon. |
| 7 | REDESIGN | What people are saying | The heart of step 2, and it quotes no viewer: the sources are press and statistics sites. Replace with overall sentiment, then Love, Annoys, Ask for, each with real comments. |
| 8 | DELETE | Views chart | No step uses it, and the conclusion already gives its numbers. |
| 9 | TRIM | Conclusion | 124 words at the very end. Keep two sentences and move them to the top. |
| 10 | REDESIGN | How to improve | Rename "Ideas to test". Give each a "Test this" button that fills in step 3. Number them: three of five say HIGH. |

## Posts

`src/creator/Posts.tsx`

![Posts](components/4-posts.jpg)

| # | Verdict | Component | How |
|---|---|---|---|
| 1 | REDESIGN | Posts tab | Not one of your four steps. Keep the page, drop the tab: open it from a comment in step 2, as proof. |
| 2 | DELETE | Number and subtitle | Explains nothing the list does not show. |
| 3 | DELETE | Live and Pause | Simulated, changes every 4 seconds and can move rows while you present. Keep the "Simulated data" label. |
| 4 | DELETE | Status counts | Look like buttons, do nothing, and count five posts. |
| 5 | TRIM | Platform and sorting | Keep platform. Always sort by what needs attention. |
| 6 | KEEP | Post row | The best component in the app: what, how it goes, what to do. |
| 7 | TRIM | Calm posts | "On track" and "Performing as expected" say the same. Show advice only when there is something to do. |

## Post detail

`src/creator/PostDetail.tsx`

![Post detail](components/5-post-detail.jpg)

| # | Verdict | Component | How |
|---|---|---|---|
| 1 | DELETE | Second badge | "Seen badly" sits just above "Action needed". |
| 2 | TRIM | Advice card | Keep the alert and the draft reply. Drop "if it passes 45%, take it down": nothing supports that number. |
| 3 | TRIM | How it's going | Repeats the red line above. One sentence. |
| 4 | DELETE | Views per hour | No scale, so nobody can tell 10K from 1M, and no step uses it. |
| 5 | KEEP | Key moments | Short and specific. |
| 6 | KEEP | What comments agree on | This is the data step 2 needs. Move it to the left, first. |
| 7 | REDESIGN | Latest comments | Wrong data: a festival post shows comments about the polygraph show. Put two fitting comments under each theme instead. |

## Step 3: Test an idea

`src/creator/HitLabSandbox.tsx`

![Step 3: Test an idea](components/6-hitlab-form.jpg)

| # | Verdict | Component | How |
|---|---|---|---|
| 1 | KEEP | Title and label | Best headline in the app. Drop only "03 / HitLab". |
| 2 | REDESIGN | Clip link | Step 3 starts from an idea, not a finished clip. Replace with a text box for 2-3 sentences. Keep the link as an optional extra. |
| 3 | KEEP | Title field | Keep, and add a thumbnail under it. Today the example clip ignores what you type here. |
| 4 | DELETE | Who do you want to reach? | For Selly the answer is ignored. Step 2 already knows the audience. |
| 5 | DELETE | Empty panel | Two thirds of the page to say nothing. Use the space for versions A, B and C, side by side. |

## Step 3: The answer

`src/creator/HitLabSandbox.tsx`

![Step 3: The answer](components/7-hitlab-result.jpg)

| # | Verdict | Component | How |
|---|---|---|---|
| 1 | REDESIGN | Form beside the result | Takes a quarter of the width for the whole page. Fold it into an "Edit idea" button. |
| 2 | REDESIGN | Previous tests | The start of step 4: let people tick 2 or 3, then Compare. |
| 3 | TRIM | Clip card | Merge with the verdict. The title appears three times. |
| 4 | REDESIGN | Score | 88 has a red ring, which reads as bad. Colour by score. Two sentences, no view forecast. |
| 5 | KEEP | What people will think | Concrete and fun to read. Your best demo moment. |
| 6 | DELETE | Predicted impact | "12-20M season views" cannot be defended, and no step asks for it. |
| 7 | REDESIGN | Who it's for + reactions | Two cards, mostly the same groups. Make two lists: "Will like it" and "May object", each with the reason and a comment from step 2. |
| 8 | DELETE | Gain and risk | Invented follower numbers. Move the two risk reasons into "May object". |
| 9 | DELETE | Moments that matter | An idea has no minutes yet. |
| 10 | REDESIGN | Before you publish | Step 4 asks for one thing to improve. Show the top one right under the score, the rest smaller. |
| 11 | DELETE | Ask your top followers | Not in your steps, and the replies always repeat the same two sentences. Your decision: a teammate owns it. |

## Any other clip

`src/creator/mock.ts (mockSandbox)`

![Any other clip](components/8-any-other-clip.jpg)

| # | Verdict | Component | How |
|---|---|---|---|
| 1 | FIX | The verdict | Any clip except the example gets one of two fixed texts. The score comes from the link and title, not the content. |
| 2 | FIX | Who it's for + reactions | The same groups and the same quotes for every clip. Use the Love, Annoys and Ask-for lists from step 2. |
| 3 | FIX | Moments that matter | "Cook with my grandma" gets a "regional joke at 0:34". So does every other clip. |
| 4 | FIX | Before you publish | The same four tips for every clip, so step 4 would have nothing to compare. |

## Header, menu, footer

`src/App.tsx`

![Header, menu, footer](components/9-header-menu-footer.jpg)

| # | Verdict | Component | How |
|---|---|---|---|
| 1 | REDESIGN | Tabs | Name them after your steps: Audience, Test, Compare. Step 1 stays in the menu once it is done. |
| 2 | DELETE | "Creator studio" label | There is only one role left. |
| 3 | KEEP | Profile menu | Short and aligned since the cleanup. |
| 4 | TRIM | Footer | Keep only "Demo, no live services". The rest is decoration. |

## Sign-up and sign-in (no image)

| Verdict | Component | How |
|---|---|---|
| KEEP | Name, email, password | Short and clear. |
| DELETE | "Check your inbox" screen | No email is sent. Go from sign-up straight to step 1 until there is a real service. |
| DELETE | Forgot and reset password | Both only show a notice today. Add them back with real accounts. |

## Your decisions

1. **Posts.** Recommendation: keep the page, drop the tab, and open it from the comments in step 2.
2. **Live updates.** Recommendation: delete. `docs/TEAM_PLAN.md` uses a post turning red live as a demo moment, so agree with the team first.
3. **Ask your top followers.** Recommendation: delete from the demo. A teammate owns it.

## Order of work

1. Fixes 1 to 6.
2. Step 2: overall sentiment and the three lists on Overview, from the post data. Then trim the rest of the page.
3. Step 3: idea, title and thumbnail; short result.
4. Step 4: the compare page.
5. Tabs, welcome page, small deletions, text size.

Step 3 changes the input of `analyzeClip` in `src/creator/api.ts` and `SandboxResult` in `src/creator/types.ts`. Tell the teammates who work on the backend before that change.
