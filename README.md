# Social Media API


[![Deploy](https://github.com/ilybueface/SocialMediaApi/actions/workflows/deploy.yml/badge.svg)](https://github.com/ilybueface/SocialMediaApi/actions/workflows/deploy.yml)

REST API for a social media platform built with Django REST Framework.

Users can view and share posts, subscribe to each other, share stories, like posts and get notified about likes, comments and new followers

The API supports pagination, filtering, and sorting for all list endpoints



## Frontend

The repository also contains **Pulse**, a React + TypeScript web app for this API: feed, stories, posts, likes, comments, saved posts, notifications, profiles, follows and settings. It is served by nginx next to the API when you run `docker compose up`.

See [frontend/README.md](frontend/README.md) for setup, architecture and tests.


## Tech stack

- Python
- Django 6.x
- Django REST Framework
- Nginx
- GitHub Actions
- Aiogram 3.x
- PostgreSQL
- Docker + Docker compose
- Redis
- Celery
- pytest
- JWT (djangorestframework-simplejwt)
- React + TypeScript + Vite (frontend)


## How to run

### Prerequisites

* **Docker**
* **Docker compose**


### Running the Application

1. **Clone the repository:**

```bash
git clone https://github.com/ilybueface/SocialMediaApi
cd SocialMediaApi
```

2. **Configure the environment:**


Create a `.env` file in the root folder and add your keys there, following the example below:

```.env
POSTGRES_DB=social_media_db
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres
POSTGRES_ENGINE=...
POSTGRES_PORT=...
SECRET_KEY=...
TELEGRAMM_KEY=(your telegram token)
TELEGRAMM_CHAT_ID=(your telegram id)
ALLOWED_HOSTS=.....
DEBUG=True or False(choose the mode yourself)
```

3. **Build and launch containers**

```bash
docker compose up --build -d
```

The web app is then available at http://localhost and the API docs at http://localhost/api/docs/.


## Running tests

**Running in a container that is already up**

If the project is already running via `docker compose up`, execute the following command in a separate terminal tab:
```bash
docker compose exec web pytest
```

## Telegram Bot

An **asynchronous Telegram bot** built with the **Aiogram 3.x** framework is integrated into the project. Its primary purpose is to simplify DevOps routines by providing basic infrastructure monitoring tools directly within the messenger.

### Key Features:
* **Container Monitoring:** Using the `/status` command, the bot checks the Docker environment and displays the current state of the containers (e.g., `running` or `exited`).
* **Error Logging:** The bot automatically forwards logs with the **ERROR** severity level specifically caught during HTTP request processing (`django.request`). Manual errors logged outside the HTTP request lifecycle will not be sent to the chat.
* **Access Control (Custom Handler):** Access to the bot is strictly restricted. A custom authentication handler ensures that the bot only processes commands sent by the specific owner (validated against `TELEGRAMM_CHAT_ID`).

### Important Technical Considerations:
* The `/status` command displays **only** the container statuses within Docker. There is no web-level application check (HTTP health check).
* The bot never touches the Docker socket directly. It connects to a `docker-proxy` service ([docker-socket-proxy](https://github.com/Tecnativa/docker-socket-proxy)) that only allows listing containers, so starting, stopping or `exec` into containers is refused. The bot itself runs as a non-root user.
* The system is designed strictly for basic `ERROR` log forwarding and container status viewing. It does not implement complex third-party infrastructure health monitoring or advanced secure access protocols.


## CI/CD & Deployment (GitHub Actions)

The project includes a complete Continuous Integration and Continuous Delivery (CI/CD) pipeline powered by **GitHub Actions**. This ensures code reliability and automates server updates.

### Workflow Breakdown:
* **CI Testing:** Every push or pull request automatically triggers the test pipeline. It sets up an isolated environment, configures the database, installs dependencies, and runs the entire test suite using `pytest`.
* **CD Deployment:** Once all tests pass successfully, GitHub Actions automatically deploys the latest changes to the remote production server, eliminating manual steps. The deploy applies database migrations (`manage.py migrate`) before restarting the containers.
* **Environment Separation:** 
  * `docker-compose.yml` is optimized for local development and testing.
  * `docker-compose.prod.yml` is used for the production server. It is tailored for live deployment, running containers in the background (`-d`), managing the **Nginx** web server, and orchestrating production-ready service communication.

## Celery + Redis

The project is configured for asynchronous notification delivery. Instead of overloading the web server's main thread, operations that don’t need to block the response have been offloaded to dedicated background processes.

### What is happening?
When a user publishes a post, **the web server immediately returns a success response** without waiting for the notification to be processed. The actual delivery (`send_user_notification`) is pushed to Redis as a background task. The user receives an instant confirmation that their post is published, while a separate Celery worker process handles the simulated notification delivery by logging the message to the console in the background.

### Why is it designed this way?
* **Instant Response (UI/UX):** Outbound network requests introduce unpredictable latency. Moving this logic out of the request-response cycle ensures the user never experiences frozen screens.
* **Production-Ready Retry Strategy:** Currently, the task simulates the delivery by logging it to the console. However, the error-handling configuration-! including `autoretry_for=(ConnectionError, Timeout)`, a limit of 20 retries, and an exponential backoff capped at 30 seconds-is intentionally pre-configured for a future production upgrade to a real HTTP request (e.g., integration with an external SMS or Email gateway).
* **Database State Safety:** Tasks are dispatched strictly using `transaction.on_commit`. This guarantees that the notification message is sent to the broker only *after* the Django database transaction is successfully committed. Without this, a fast Celery worker could try to fetch a post that does not yet exist in the database.
* **Production-Ready Security:** For security reasons, the Celery worker process runs as a non-root user within the container environment to mitigate privilege escalation risks.

### What role does Redis play?
**Redis acts as the message broker (the task queue).**
* Django does not execute the `send_user_notification` function code directly. Instead, it serializes the function arguments into a lightweight message and drops it into Redis.
* The message remains stored safely inside Redis until an available **Celery worker process** fetches it. 
* *Note on reliability:* Under default Celery settings, tasks are acknowledged immediately upon receipt. This setup specifically protects against web server (Django) crashes while tasks are waiting in the queue, but does not guarantee delivery if the Celery worker process itself is abruptly terminated mid-execution.


## Rate limiting (throttling)

The API uses DRF throttling. Counters are stored in Redis (`CACHE_URL`, default `redis://redis:6379/1`), so limits are shared between all gunicorn workers. When a limit is exceeded the API returns `429 Too Many Requests` with a `Retry-After` header.

| Scope | Applies to | Limit |
|---|---|---|
| `anon` | any unauthenticated request | 100/hour (`THROTTLE_ANON`) |
| `user` | any authenticated request | 1000/hour (`THROTTLE_USER`) |
| `login` | `POST /api/token/` | 10/minute |
| `token_refresh` | `POST /api/token/refresh/` | 30/minute |
| `register` | `POST /backend/user/` | 5/hour |
| `posts` / `stories` | creating posts / stories | 30/hour |
| `comments` | creating comments | 60/hour |
| `likes` | like / unlike | 60/minute |
| `follows` | follow / unfollow | 30/minute |

Limits are configured in `REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]` in `settings.py`.

## API Endpoints

| Method | Endpoint                     | Description                          |
|--------|------------------------------|--------------------------------------|
| POST   | /api/token/                  | Get JWT tokens                       |
| GET    | /backend/post/               | Get feed (posts from followed users) |
| POST   | /backend/post/               | Create post                          |
| POST   | /backend/post/{id}/like/     | Like a post                          |
| DELETE | /backend/post/{id}/unlike/   | Unlike a post                        |
| POST   | /backend/user/{id}/follow/   | Follow a user                        |
| DELETE | /backend/user/{id}/unfollow/ | Unfollow a user                      |
| GET    | /backend/post/{id}/comments/ | Get post comments                    |
| GET    | /backend/story/              | Active stories                       |
| GET    | /backend/notification/       | Your notifications, newest first     |
| GET    | /backend/notification/unread_count/ | Number of unread notifications |
| POST   | /backend/notification/{id}/read/    | Mark a notification as read    |
| POST   | /backend/notification/read_all/     | Mark all notifications as read |


## 🚀 API Documentation & Testing

The complete and interactive API documentation is available via Swagger UI once the project is running:

🔗 **[http://localhost:80/api/docs/](http://localhost:80/api/docs/)**

### 🔒 Access & Permissions Note
* **Without an Authentication Token:** You can only browse the available endpoints, view the API schema, and perform user registration (`/backend/user/`).
* **For Protected Endpoints:** To test creation, modification, or deletion endpoints directly inside Swagger, you must first register/login, obtain a JWT/Token, and authorize yourself using the **"Authorize"** button at the top of the Swagger page.


## What I built with Claude Code

I worked on this project together with [Claude Code](https://claude.com/claude-code). I set the tasks, reviewed the results and decided what goes into `main`. Claude Code explored the code, wrote the changes and tests, ran them, checked the result in the browser and committed. Details are in the sections below. In short:

1. **Notifications:** likes, comments and follows now notify the author, with a notifications page and an unread badge in the frontend.
2. **Frontend tests:** I had started the tests myself, and Claude Code finished the suite. It grew from 27 to 169 tests and covers every page, stories, the layout, the UI kit and the API client.
3. **UI components:** avatars fall back to initials when the picture is missing, and each user's avatar color now comes from their name. The feed re-renders only the post that changed.
4. **nginx fix:** after the `web` container was recreated, the API returned 502 until nginx was restarted. nginx now looks up the backend on each request.
5. **Security audit and fixes:**
   - Closed a hole that allowed unlimited password guessing (spoofed `X-Forwarded-For`).
   - Rate limited the admin login.
   - Added refresh token rotation and real logout.
   - Added CSP and security headers.
   - Isolated the Telegram bot from the Docker socket.
   - Pinned dependencies and added migrations to the deploy.
6. **Branches:** work pushed to `notifications` after PR #2 was merged never reached `main`. It went in through PR #3.

Checked: 130 backend tests, 169 frontend tests, linters, the production build, and the app running in Docker and opened in Chrome.

## Notifications (built with Claude Code)

The notifications feature was designed and implemented in one session with [Claude Code](https://claude.com/claude-code). Claude Code proposed the feature after reviewing the codebase, then wrote the backend, the frontend and the tests, ran them, and committed the result.

**Backend**
- `Notification` model with recipient, actor, verb (`like`, `comment`, `follow`), links to the post, comment, like or follow it came from, and an `is_read` flag. Migration `0008_notification`.
- A notification is created in the same transaction as the like, comment or follow. Nobody is notified about their own actions.
- Every link uses `on_delete=CASCADE`, so unliking, unfollowing or deleting a comment or post removes its notification too.
- `NotificationViewSet`: list with pagination and `is_read` / `verb` filters, retrieve, delete, `unread_count`, `read` and `read_all`. Users only see their own notifications.
- Notifications are written synchronously instead of through Celery: it is one insert, and an async task could run after the user has already unliked the post.
- 13 pytest tests in `backend/test_notifications.py`. The OpenAPI schema (`docs/openapi.yml`) was regenerated.

**Frontend**
- A `/notifications` page: actor avatar with an icon for the kind of notification, post text or comment quote, relative time, unread highlight, "Mark all as read", "Load more", and loading, empty and error states.
- An unread badge in the sidebar and a bell in the mobile header. The count is polled every 30 seconds and on window focus.
- Opening a notification marks it read and goes to the post, or to the profile for a follow. Marking as read updates the UI immediately and rolls back if the request fails.
- TypeScript types regenerated from the schema. 5 Vitest tests in `NotificationsPage.test.tsx`, and the Playwright test in `e2e/interactions.spec.ts` now checks that the author is notified.

**Verified:** 79 backend tests, 27 frontend unit tests and 3 Playwright e2e tests pass against a real backend. The page was checked in the browser on desktop and mobile.

## Frontend tests and UI kit (with Claude Code)

The frontend test suite was finished and the shared UI components were reviewed with [Claude Code](https://claude.com/claude-code). The suite grew from 27 to 163 Vitest tests in 33 files.

**What Claude Code did**
- Checked the test files that had already been started (all complete and passing), then listed the parts of the app that still had no tests.
- Wrote tests for the app layout (`AppLayout.test.tsx`): sidebar links, the active section, search from the side panel, theme switch, the new post dialog and sign out.
- Wrote tests for the story composer (`StoryComposerDialog.test.tsx`): text and image-only stories, removing the image, server errors and cancel. Added tests to `StoriesBar.test.tsx` for moving between authors' stories and closing the viewer.
- Wrote 32 tests for the UI kit in `frontend/src/components/ui`: `Avatar`, `Button`, `Dialog`, `FormField`, `FormAlert`, `ImagePicker`, the empty, error and loading states, `Card` and `Skeleton`. They check rendering, props, mouse and keyboard interaction, and accessibility attributes.
- `Avatar` now falls back to initials when the image fails to load. Its color is now picked from the whole name instead of its length, so names of the same length no longer all get the same color, and initials no longer split emoji. The logic lives in `avatarStyles.ts`.
- `PostCard` is wrapped in `React.memo`. Posts the user didn't touch keep the same object in the cache, so liking one post now re-renders only that card instead of the whole feed.
- Checked the bundle: pages and zod are already lazy-loaded, and the main chunk is 128 kB gzip, mostly React, the router and React Query. Lazy-loading the dialogs would save only 2–3 kB, so it was left as is.

**Verified:** typecheck, lint, Prettier, the production build and all 163 frontend tests pass. It was not checked in the browser, because the backend wasn't running.


## Security hardening (with Claude Code)

A security audit was run with [Claude Code](https://claude.com/claude-code) against the OWASP Top 10, secrets, dependencies and HTTP headers. It produced these fixes:

- **Rate limits can't be bypassed anymore.** Django now trusts only the client address that nginx appends to `X-Forwarded-For` (`NUM_PROXIES=1`). Before, a client could send a new header with each request and guess passwords without limit. nginx also limits `/api/token/` and `/admin/login/` to 10 attempts per minute per IP.
- **Sessions can be revoked.** Refresh tokens rotate on every refresh, and the old one is blacklisted. Logout calls `POST /api/token/blacklist/`. Browser tabs refresh one at a time (Web Locks), so they never reuse a revoked token. A rate limit or server error during refresh no longer signs the user out.
- **Headers.** The frontend gets a strict Content Security Policy plus `X-Frame-Options`, `nosniff`, `Referrer-Policy` and `Permissions-Policy`. Uploaded media is served sandboxed, and nginx hides its version.
- **The Telegram bot no longer holds the Docker socket.** It talks to `docker-socket-proxy`, which only allows listing containers, and it runs as a non-root user.
- **Smaller fixes:** a comment can't be moved to another post, `CorsMiddleware` is in the right place, and Python dependencies are pinned to tested versions.
- **Deploy** now runs `python manage.py migrate` before restarting. Run `python manage.py flushexpiredtokens` periodically (for example daily) to prune the token blacklist.

`npm audit` and `pip-audit` report no known vulnerabilities. 130 backend and 169 frontend tests pass.

## Architecture

![Architecture diagram](docs/architecture.png)