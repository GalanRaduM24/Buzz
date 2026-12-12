# hitlab.

**Test it before the world sees it.** A creator studio frontend: connect your channels, understand your audience, and test ideas before you post.

## The flow

| Step                       | Page                        | What it shows                                                                           |
| -------------------------- | --------------------------- | --------------------------------------------------------------------------------------- |
| 1. Connect the channel     | `#artist/channels`          | Profile links or handles                                                                |
| 2. Understand the audience | `#artist/overview`          | Overall sentiment; what viewers love, what annoys them, what they ask for; who they are |
| 3. Test an idea            | `#artist/hitlab`            | Idea, title and thumbnail in; who will like it, who may object and one thing to improve |
| 4. Compare and choose      | `#artist/compare`           | Two or three versions side by side, with a pick and the reason                          |
| Supporting                 | `#artist/posts`, `.../<id>` | The posts behind the comments, with advice. Opened from step 2                          |

The old music research workspace, the Fan role, the profile page and the three-step onboarding were removed. Their links open the overview.

Everything runs on mocks behind `creatorApi` in `src/creator/api.ts`. The answer to an idea comes from simple word rules in `src/creator/mockIdea.ts`, checked against the comment themes of the posts; a model should replace them. The team split for the next steps is in [`docs/TEAM_PLAN.md`](docs/TEAM_PLAN.md).

## Live development

Quick start on macOS or Linux: `./start.sh` (or `npm start`) installs dependencies if needed, starts the dev server and opens the browser. Pass a port as the first argument, e.g. `./start.sh 3000`. On Windows use `npm run dev`.

```sh
npm ci
npm run dev
```

Open **http://localhost:5173/** and choose **Try the demo**, then **Use demo channels**. Demo sign-in credentials: `demo@hitlab.local` / `hitlab-demo123`.

```sh
npm run build
npm run preview
npm run lint
npm run test:e2e
```

Production builds have no demo session, so nobody can sign in there until a real authentication service is connected. Browser tests use installed Google Chrome, configurable through `PLAYWRIGHT_CHROME_PATH`.

## Honest frontend boundaries

This repository implements no backend. Sign-in, channel analysis, comments and predictions are **simulated**, and the UI says so. Nothing is posted or sent anywhere.

The session, the display name and the connected channels use `sessionStorage`, in development only. Signing out ends the session. No credentials are logged or stored.

## Stack

React 19, TypeScript, Vite, plain CSS, Motion, Zustand, Radix Dialog and Lucide. Pages load lazily; reduced motion, keyboard focus and modal focus are handled.

- `src/creator/`: the pages, the mock data and `creatorApi`
- `src/auth/`: welcome, sign-up and sign-in
- `src/lib/session.ts`: the demo session
- `tests/`: Playwright tests, including accessibility checks

## Media

Self-hosted Cormorant Garamond and Inter: Google Fonts, SIL Open Font License.

App icons: [Simple Icons](https://simpleicons.org), CC0. The logos belong to their owners.
