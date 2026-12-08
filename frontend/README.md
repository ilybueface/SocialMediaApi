# Pulse — web frontend for SocialMediaApi

A single-page web app for the [SocialMediaApi](../README.md) backend. People can sign up, follow each other, publish posts and 24-hour stories, like, comment, save posts and edit their profile. Every screen talks to the real API; there is no mocked data.

## Built with Claude Code

This frontend was built entirely with [Claude Code](https://claude.com/claude-code), Anthropic's AI coding agent, working in this repository on top of the existing Django backend. I set the requirements and reviewed and approved the plan and every backend change. Claude Code explored the API, proposed the architecture, and wrote the code, tests, Docker setup, CI and this documentation.

## Screenshots

| Feed                               | Post and comments                  |
| ---------------------------------- | ---------------------------------- |
| ![Feed](docs/screenshots/feed.png) | ![Post](docs/screenshots/post.png) |

| Profile                                  | Mobile, light theme                    |
| ---------------------------------------- | -------------------------------------- |
| ![Profile](docs/screenshots/profile.png) | ![Mobile](docs/screenshots/mobile.png) |

## Features

- **Auth:** register, sign in, sign out, silent JWT refresh, protected routes, redirect back to the page you came from after signing in
- **Feed:** posts from people you follow, sorted by latest or top, with "Load more" paging, loading skeletons, an empty state and an error state with retry
- **Posts:** create with text and an image, edit and delete your own, a detail page, copy link
- **Likes and saved posts:** optimistic updates that roll back if the request fails
- **Comments:** list, add (Ctrl/Cmd + Enter), delete your own
- **Stories:** 24-hour stories with unseen rings, a full-screen viewer with auto-advance and keyboard controls, view counts on your own stories
- **Notifications:** likes, comments and new followers, an unread badge in the navigation (polled every 30 seconds), mark one or all as read
- **People:** search by name or username, follow and unfollow, profile pages with the user's posts
- **Settings:** profile photo, name, bio, birth date, password
- **UI:** responsive from 360px, light and dark theme (follows the system by default), keyboard accessible, visible focus states, labelled controls

## Stack

|                                | Why                                                                                         |
| ------------------------------ | ------------------------------------------------------------------------------------------- |
| React 19 + TypeScript (strict) | Typed components, strict null checks and no `any`                                           |
| Vite                           | Fast dev server and build, with a dev proxy to the API                                      |
| React Router                   | Nested layouts, protected routes and lazy-loaded pages                                      |
| TanStack Query                 | Server state: caching, paging, retries, optimistic updates                                  |
| React Hook Form + Zod          | Forms with schema validation on the client, and backend errors shown on the matching fields |
| Tailwind CSS 4                 | One design system in a single CSS file; themes are CSS variables                            |
| openapi-typescript             | API types generated from the backend's OpenAPI schema                                       |
| lucide-react                   | Consistent, tree-shaken icons                                                               |
| Vitest + Testing Library       | Unit and component tests                                                                    |
| Playwright                     | End-to-end smoke tests against the real backend                                             |

## Getting started

Requirements: Node.js 22.13 or newer, and the backend running on `http://localhost:8000` (see the [root README](../README.md)).

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173. The Vite dev server proxies `/backend`, `/api` and `/media` to the backend, so no CORS setup is needed.

### Environment variables

| Variable                | Default                 | Purpose                                                                                        |
| ----------------------- | ----------------------- | ---------------------------------------------------------------------------------------------- |
| `VITE_API_URL`          | empty                   | Base URL of the API. Leave empty to call the same origin (Vite proxy in dev, nginx in Docker). |
| `VITE_DEV_PROXY_TARGET` | `http://localhost:8000` | Where the dev and preview servers proxy API requests.                                          |

### Scripts

| Command                           | What it does                                             |
| --------------------------------- | -------------------------------------------------------- |
| `npm run dev`                     | Start the dev server with hot reload                     |
| `npm run build`                   | Type-check and build to `dist/`                          |
| `npm run preview`                 | Serve the production build locally (with the API proxy)  |
| `npm run lint`                    | ESLint                                                   |
| `npm run format` / `format:check` | Prettier                                                 |
| `npm run typecheck`               | TypeScript without emitting files                        |
| `npm test`                        | Unit and component tests (Vitest)                        |
| `npm run test:e2e`                | Playwright end-to-end tests                              |
| `npm run generate:api`            | Regenerate `src/api/schema.d.ts` from `docs/openapi.yml` |

## Project structure

```
src/
├── api/            # HTTP client, error mapping, token storage, endpoints, generated types
├── app/            # App root, providers, router, query client
├── components/
│   ├── layout/     # App shell: sidebar, mobile navigation, theme toggle
│   ├── toast/      # Toasts
│   └── ui/         # Buttons, inputs, dialogs, avatars, skeletons, empty/error states
├── features/       # One folder per feature: pages, components, hooks, schemas
│   ├── auth/  comments/  favorites/  feed/  notifications/
│   └── posts/  profile/  stories/  users/
├── hooks/  theme/  utils/
└── test/           # Test setup, fetch mock, fixtures, app renderer
e2e/                # Playwright specs
```

## How auth works

1. `POST /api/token/` returns an access token (5 minutes) and a refresh token (1 day). Both are kept in `localStorage`.
2. `src/api/client.ts` adds `Authorization: Bearer <access>` to every request.
3. On a `401`, the client refreshes the access token once and retries the request. Parallel requests share a single refresh call, so there are no refresh loops.
4. Every refresh returns a new refresh token, and the backend blacklists the old one. Browser tabs refresh one at a time (Web Locks), so a tab never sends a token another tab has already rotated.
5. If the refresh is rejected (`401`), the tokens are cleared, the query cache is reset and the user is sent to `/login`. After signing in they return to the page they were on. A rate limit or server error during refresh keeps the session.
6. Logout clears the tokens and calls `POST /api/token/blacklist/`, so the refresh token stops working on the server too.
7. The current user comes from `GET /backend/user/me/`.

### Why the tokens are in `localStorage`

This is a deliberate trade-off. Any script running on the page can read `localStorage`, so an XSS bug would leak the tokens. An `httpOnly` cookie would hide them from scripts, but then the API needs CSRF protection and cookie-based auth in DRF, and the API is also used by clients other than this browser app.

What limits the risk:

- A strict Content Security Policy (`script-src 'self'`, no inline scripts, `object-src 'none'`), set in `nginx/nginx.conf`.
- User content is rendered only as text. The app never uses `dangerouslySetInnerHTML`.
- The access token lives 5 minutes. A stolen refresh token stops working after the next rotation or logout, because the backend blacklists it.

If the app ever renders user HTML or loads third-party scripts, the refresh token should move to an `httpOnly` cookie.

## Architecture

- **Server state lives in TanStack Query; client state stays minimal.** Only auth and theme use React context. Query keys are defined in one place (`src/api/queryKeys.ts`).
- **One API client.** It handles the base URL, auth header, JSON or `FormData` bodies, `AbortSignal` cancellation and token refresh. Every DRF error shape (`{detail}`, field errors, `non_field_errors`, a plain string, an empty body) becomes one typed `ApiError` with `status`, `message` and `fieldErrors`.
- **Types come from the backend.** `docs/openapi.yml` is exported from drf-spectacular, and `openapi-typescript` turns it into `schema.d.ts`. Field names and shapes are never written by hand.
- **Optimistic updates with rollback.** Likes, saved posts and follows update every cached copy of a post or user immediately (feed pages, detail page, saved list) and restore the snapshot if the request fails.
- **Feature folders.** Each feature owns its pages, components and hooks, while shared UI stays in `components/ui`. Pages other than the feed are lazy-loaded.
- **Accessibility.** The app uses semantic landmarks, a skip link, labelled controls, `aria-invalid` and `aria-describedby` on form errors, native `<dialog>` for modals and `aria-live` notifications. It also respects `prefers-reduced-motion`.
- **Security.** User content is rendered as text only (no `dangerouslySetInnerHTML`), and no secrets are kept in the repo.

## Testing

```bash
npm test              # unit and component tests
npm run test:e2e      # needs the backend on :8000; builds and serves the app on :4173
E2E_BASE_URL=http://localhost:5173 npm run test:e2e   # run against an already running dev server
```

169 Vitest tests in 33 files and 3 Playwright tests. Page tests render the real router with a mocked `fetch` (`src/test/renderApp.tsx`, `src/test/fetchMock.ts`), so they go through routing, auth, React Query and the components together.

- **API and auth:** the API client (auth header, single refresh, logout on a failed refresh, error mapping, network errors), token storage, protected and guest routes, login and registration forms (redirects, client validation, backend field errors).
- **Pages:** every state of the feed (loading, empty, error with retry, paging, optimistic like with rollback, Top tab, composer), post detail (comments, edit, delete, favorites, copy link), profile (follow with rollback), settings (profile, password, avatar upload), people search, favorites and notifications.
- **Stories:** grouping, the viewer (first unseen story, keyboard navigation between stories and authors, view counts, delete, close) and the composer (text and image stories, server errors, cancel).
- **Layout:** sidebar links and the active section, search from the side panel, theme switch, new post dialog, sign out.
- **UI kit (`src/components/ui`):** `Avatar` (fallback to initials when the image fails), `Button` (type, variants, keyboard, loading state), `Dialog` (close button, backdrop, Escape, hidden title), `FormField` (label, hint, `aria-invalid`, accessible description), `ImagePicker` (preview, object URL cleanup), empty, error and loading states.
- **Utilities and hooks:** schemas, server error mapping, post cache updates, date and count formatting, display names, debounce, theme and toasts.

The Playwright tests register real users, then publish a post, follow, like and comment. They create a few accounts per run, and the backend allows 5 registrations per hour per IP.

## Deployment

- `Dockerfile` builds the app with Node and serves `dist/` with nginx (`nginx.conf`): SPA fallback, long-lived caching for hashed assets, `no-cache` for `index.html`.
- In `docker-compose.yml` the root nginx sends `/backend`, `/api`, `/admin` and `/staticfiles` to Django, `/media` to the media volume, and everything else to the frontend. Everything is served from one origin, so CORS is not needed.
- CI (`.github/workflows/demo.yml`) runs lint, format check, typecheck, unit tests, the build and a Docker build, then the Playwright tests against a real Postgres and Redis. The deploy workflow pushes `ghcr.io/ilybueface/socialmediaapi-frontend` and the server pulls it.

```bash
docker compose up --build   # from the repository root, then open http://localhost
```
