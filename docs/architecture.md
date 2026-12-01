# OctoFit Tracker architecture

OctoFit Tracker is a three-tier application for a school fitness program. The starter code includes API contracts and intentionally incomplete implementation points so you can use GitHub Copilot agent mode in a test-driven loop.

![Three-tier OctoFit architecture](../.github/images/octofit-architecture.svg)

## Tier boundaries

- **Presentation tier**: React 19, Vite, React Router, Bootstrap, and a shared API client in `octofit-tracker/frontend/src`.
- **Logic tier**: Express and TypeScript routes/services in `octofit-tracker/backend/src` expose `/api/*` behavior on port `8000`.
- **Data tier**: Mongoose models and seed data in `octofit-tracker/backend/src/models` and `src/scripts/seed.ts` persist to MongoDB on port `27017`.

## Ports and environment rules

- MongoDB: `27017`
- Express API: `8000`
- Vite frontend: `5173`
- The browser calls relative `/api` paths. Vite proxies them to `http://localhost:8000`, so the unauthenticated API port stays private in Codespaces. `VITE_API_BASE_URL` can override the base URL.

## API contract

| Capability | Method and path | Expected behavior |
| --- | --- | --- |
| Activity tracking | `GET /api/activities`, `POST /api/activities` | List and create valid activity records. POST accepts `userId`, `teamId`, `type`, and `minutes`; `userId` and `teamId` must be well-formed IDs for an existing user and team; otherwise respond with a deliberate 4xx (never a 500 from a cast error). A created activity stores the submitted `user`, `team`, `type`, and `minutes` plus computed `points` and `occurredAt`. |
| Teams | `GET /api/teams`, `POST /api/teams` | List and create teams with members. Created and listed teams keep the submitted `name` and `mascot`. Reject a team without a name with `400`. |
| Leaderboard | `GET /api/leaderboard` | Return teams ordered by the sum of their activity points, highest first. Each entry has `teamName`, `totalPoints`, and a 1-based `rank`. |
| Workout suggestions | `GET /api/workouts/suggestions/:userEmail` | Recommend workouts from recent activity patterns for the matching seeded user's email address. The first suggestion's `focus` matches that user's goal or recent activity, with a `reason` explaining why. An email with no matching user returns a deliberate 4xx (for example, `404`). |

## Implementation decisions

Record your plan here before editing code.

- Presentation tier decision: Keep React routing and presentation components in `octofit-tracker/frontend/src`, and use the shared API client for all `/api` requests. Implement loading, empty, success, and accessible error states for each route.
- Logic tier decision: Keep Express route handlers thin and put validation and behavior in explicit TypeScript service functions under `octofit-tracker/backend/src/services`. Return deliberate 4xx responses for invalid input rather than allowing Mongoose cast or not-found failures to become 500 responses.
- Data tier decision: Define required fields and relationships in Mongoose schemas under `octofit-tracker/backend/src/models`. Use the shared database configuration and keep stable demo seeding idempotent with upserts; never clear unrelated collections or leave an existing demo user's membership in its previous team.
- Activity tracking approach: Implement model and service validation for `userId`, `teamId`, `type`, and `minutes`. Verify that both references exist and are valid ObjectIds, compute positive points and set `occurredAt`, then expose list and create responses through `GET /api/activities` and `POST /api/activities`.
- Team management approach: Require a team name and mascot, default `members` to an empty array, and allow valid member ObjectIds. Implement `GET /api/teams` and `POST /api/teams`, returning `400` for a missing team name.
- Leaderboard approach: Aggregate activity points by team, sort teams from highest to lowest total, and assign a 1-based rank to each entry. Return `teamName`, `totalPoints`, and `rank` from `GET /api/leaderboard`.
- Workout suggestions approach: Match the user by email, account for the user's fitness goal or recent activity type, and select matching seeded workouts with a reason. Return a deliberate 4xx for an unknown email.

## Test plan

Record the commands you run and what each failure means.

- Data-tier command: `npm run test:data --prefix octofit-tracker/backend`
  - Baseline: 4 failed and 1 passed. The Mongoose contract tests fail for missing required validation in `User`, `Team`, `Activity`, and `Workout`; the idempotent representative seeding test passes.
- API command: `npm run test:api --prefix octofit-tracker/backend`
  - Baseline: 4 failed. Activity and team creation currently return placeholder `501` responses, leaderboard returns no entries, and workout suggestions do not match the user's goal or activity pattern.
- Frontend command: `npm test --prefix octofit-tracker/frontend`
  - Baseline: 15 failed. The presentation routes still show implementation placeholders and do not render data or the required loading, empty, success, and accessible error states.
- Backend build command: `npm run build --prefix octofit-tracker/backend`
  - Baseline: pass.
- Frontend build command: `npm run build --prefix octofit-tracker/frontend`
  - Baseline: pass.
