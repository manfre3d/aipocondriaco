# AiPocondriaco

An AI-powered web app that playfully embraces hypochondria — users chat with an AI doctor, get a dramatised health score, and receive an AI-generated portrait of their imaginary ailments.

**Live demo:** https://aipocondriaco.onrender.com

![AiPocondriaco intro screen](docs/screenshot.png)

---

## What it does

1. **Intro & auth** — an animated landing page, then login or registration. Credentials are not stored or verified: the backend only validates the input format and returns a random `sessionId` (UUID).
2. **AI chat** — a streaming conversation (SSE) with a Gemini-backed "doctor" that collects symptoms and personal details. Replies come back as HTML and are injected through `innerHTML`.
3. **Health score** — after every exchange the model returns a 0–100 score, rendered with an up / down / flat trend indicator.
4. **AI portrait** — two-step generation: the text model writes an Italian physical description, then the image model renders it. The image is returned as a base64 `data:` URL and refreshed every other exchange.
5. **Demo mode** — with no `GEMINI_API_KEY` the server serves scripted responses, a fixed profile, a rising score sequence and a DiceBear avatar, so the whole flow can be explored without an API key or a database.

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | Angular 17 (standalone components), Angular Material + CDK 17, Bootstrap 5, SCSS |
| Build | Angular `application` builder → `frontend/dist/frontend/browser` (browser-only, no SSR) |
| Backend | Node.js / Express 4 |
| AI | Google Gemini via `@google/generative-ai` — `gemini-2.0-flash` (text), `gemini-2.0-flash-exp-image-generation` (images) |
| Database | PostgreSQL (`pg`) — legacy CRUD layer, not used by the chat flow |
| Hosting | Render (Express serves the Angular build) |

---

## Architecture notes

- **Session isolation** — the frontend keeps a `sessionId` in `localStorage`; an `HttpInterceptor` (and the raw `fetch` used for streaming) sends it as the `X-Session-ID` header. The backend holds one conversation per session in an in-memory `Map`, so history is lost on restart.
- **Streaming** — `POST /prompts/stream` writes SSE frames (`data: {"delta":"…"}`, terminated by `data: [DONE]`); the client reads the `ReadableStream` and re-enters change detection with `NgZone.run()`.
- **Route guard** — `authGuard` redirects to `/` when no `sessionId` is present.
- **Client persistence** — chat history is mirrored in `localStorage` under `aip_messages_<sessionId>`.
- **Language split** — the UI is in English, while the system prompt and the extracted profile are in Italian; `data.service.ts` maps the Italian keys to English labels.
- **Responsive** — the sidebar collapses below the 768px breakpoint.

---

## API

Every `/prompts` endpoint is scoped by the `X-Session-ID` header (falls back to `default` when absent).

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/auth/login` | Accepts any email + password, returns `{ sessionId }` |
| `POST` | `/auth/register` | Validates name, email format, password (min 6 chars) and confirmation, returns `{ sessionId }` |
| `POST` | `/prompts/stream` | Streaming chat reply (SSE) |
| `POST` | `/prompts/conversation` | Non-streaming chat reply |
| `GET` | `/prompts/conversation` | Current conversation history |
| `DELETE` | `/prompts/conversation` | Reset the session |
| `GET` | `/prompts/healthScore` | `{ healthScore }`, 0–100 |
| `GET` | `/prompts/userInfo` | Extracted key-value health profile |
| `GET` | `/prompts/generateImage` | `{ image_url, description }` |

`/utenti`, `/patologie` and `/attivitaFisiche` are also mounted but belong to the earlier database-backed version and are never called by the frontend.

---

## Project structure

```
AiPocondriaco/
├── docs/                                  # screenshot used in this README
├── frontend/                              # Angular app
│   └── src/app/
│       ├── pages/                         # intro, login, homepage, error-page
│       ├── services/web.service.ts        # HTTP client + fetch-based streaming
│       ├── data.service.ts                # Italian → English profile key mapping
│       ├── guards/auth.guard.ts           # protects /homepage
│       ├── interceptors/session.interceptor.ts   # adds X-Session-ID
│       ├── image-modal/                   # full-size avatar dialog
│       ├── user-info-modal/               # extracted profile dialog
│       └── loading-spinner/
└── server/                                # Express API
    ├── routes/                            # prompts, auth + legacy CRUD routes
    ├── mock/demo.js                       # scripted demo-mode responses
    ├── database/                          # pg config, models, services (legacy)
    ├── constants.js                       # model ids + prompt templates
    ├── utils.js                           # response cleaning / JSON sanitising
    └── server.js
```

---

## Running locally

### Prerequisites

- Node.js 18+
- A Google Gemini API key (optional — omit it to run in demo mode)
- PostgreSQL is **not** required: the chat flow never touches the database

### Backend

```bash
cd server
npm install
# optional: create a .env file with GEMINI_API_KEY=... (and PORT=... if 3000 is taken)
npm run devStart        # nodemon on http://localhost:3000
```

### Frontend

```bash
cd frontend
npm install
ng serve                # http://localhost:4200
```

There is no dev proxy: `WebService.getRadix()` targets `http://localhost:3000/` when the host is `localhost` and the current origin otherwise. Express enables CORS, so the two dev servers talk to each other directly.

### Production-like run

```bash
cd frontend && ng build
cd ../server && node server.js
```

`server.js` serves `frontend/dist/frontend/browser` as static files and falls back to `index.html` for client-side routing — that is how the Render deployment works.

---

## Environment variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GEMINI_API_KEY` | No | Gemini API key; omit to run in demo mode |
| `PORT` | No | Server port (default `3000`) |

No database URL is read from the environment: `server/database/config/db.js` holds hardcoded local credentials and swallows connection errors, so the app boots fine without PostgreSQL.

---

## Demo mode

When `GEMINI_API_KEY` is missing, `server.js` logs a warning, reports `demo` mode on startup and exports `null` in place of the Gemini client. Every AI route then falls back to `server/mock/demo.js`: four scripted HTML replies streamed chunk by chunk, a fixed user profile, a rising score sequence (65 → 78) that exercises the trend indicator, and a DiceBear avatar URL.

---

## Known limitations

- Authentication is cosmetic — no password check, no user persistence, any credentials work.
- Conversations live in server memory and are lost on restart.
- The PostgreSQL layer under `server/database/` is unused legacy code from the original project.
