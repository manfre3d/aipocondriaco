# AiPocondriaco

A comic web app about hypochondria. You declare a harmless symptom and Doctor AiPocondriaco, a character from an early twentieth-century playbill, turns it into a tragedy, watches your health collapse on his "misuratore di sventura" and has your imaginary illness painted.

It is theatre, not medical advice. The interface and the Doctor speak Italian only.

**Live demo:** https://aipocondriaco.onrender.com

![The AiPocondriaco intro, laid out like a vintage poster with a health gauge](docs/screenshot.png)

---

## What it does

1. **Intro** (`/`): the poster, with the gauge at rest on "Florido". There is no login and no registration.
2. **Consultation** (`/consulto`): the dialogue is streamed and laid out like a theatre libretto. After every reply the gauge is updated and the Doctor fills in the patient record.
3. **Verdict** (`/referto`): the needle swings to the final score, next to a portrait of the invented syndrome.
4. **Out of character**: if a message may describe a real problem (chest pain, trouble breathing, thoughts of self-harm and so on) the Doctor drops the act and points to a physician or to 112, the emergency number. The score does not change, and the comedy stays suspended until the patient starts over.
5. **Demo mode**: without a `GEMINI_API_KEY` the replies are scripted, the score goes 64, 41, 17, 3 and the portrait is a local illustration. The browser makes no request to other hosts.

---

## Tech stack

| Layer | Technology |
|-------|-----------|
| Frontend | Angular 17 (standalone components, signals), SCSS, no UI library |
| Fonts | Alfa Slab One and Libre Caslon Text, self-hosted under the OFL |
| Backend | Node.js, Express 4 |
| AI | Google Gemini through `@google/generative-ai`; the model ids are in `server/constants.js` |
| Hosting | Render (Express serves the Angular build) |

---

## Architecture notes

- **State**: `ConsultationStore` holds messages, scores, patient record and portrait as signals and mirrors them in `localStorage`, so every page survives a reload. Pages never call the API directly.
- **Session**: the client creates a random id on first use and sends it as `X-Session-ID`. The server keeps one conversation per id in memory.
- **Streaming**: `POST /prompts/stream` answers with server-sent events, read with `fetch` because `HttpClient` cannot expose a body while it streams.
- **Serious symptoms**: two nets. `server/serious.js` matches known patterns before the model is called; for the rest, the system prompt asks the model to answer with a marker only, which the server replaces with a fixed reply. The client also tells the server when the comedy is suspended, so a restart does not resume it.
- **Untrusted text**: the Doctor's replies are HTML sanitised by Angular through `[innerHTML]`; the patient's text is always interpolated.
- **Accessibility**: usable by keyboard, with visible focus; `prefers-reduced-motion` stops the needle and shows each reply at once.

---

## API

Every endpoint is scoped by the `X-Session-ID` header.

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `POST` | `/prompts/stream` | Body `{ messagePrompt, suspended? }`, streamed reply |
| `GET` | `/prompts/healthScore` | `{ healthScore }`, 0 to 100 |
| `GET` | `/prompts/userInfo` | Patient record, flat object with Italian labels |
| `GET` | `/prompts/generateImage` | `{ image_url, title, description }` |
| `DELETE` | `/prompts/conversation` | Forgets the session |

The `GET` endpoints wrap their result in `{ success, data }`. The stream sends `data:` frames: an optional `{"serious":true}` first, then `{"delta":"..."}`, closed by `[DONE]`, or `{"error":"..."}` on failure.

`/utenti`, `/patologie` and `/attivitaFisiche` belong to an earlier database-backed version and are not used by the app.

---

## Project structure

```
AiPocondriaco/
├── docs/                      # screenshot used in this README
├── frontend/src/
│   ├── app/
│   │   ├── core/              # store, API client, session, score zones
│   │   ├── shared/gauge/      # the SVG gauge
│   │   └── pages/             # intro, consultation, verdict, error-page
│   ├── assets/                # fonts, favicon, demo portrait
│   └── styles.scss            # palette, type and shared styles
└── server/
    ├── routes/prompts.js      # the API (the other routes are legacy)
    ├── serious.js             # detection of serious symptoms
    ├── constants.js           # model ids, prompts, fixed serious replies
    ├── mock/demo.js           # scripted consultation
    ├── test/
    ├── database/              # PostgreSQL layer (legacy, unused)
    └── server.js
```

---

## Running locally

Node.js 20 or later. No database is needed.

```bash
# API, on http://localhost:3000
cd server
npm install
npm run devStart

# App, on http://localhost:4200
cd frontend
npm install
npm start
```

The Angular dev server forwards `/prompts` to the API (`frontend/proxy.conf.js`). If the API is on another port, pass it with `API_PORT`:

```bash
cd server && PORT=3100 npm run devStart
cd frontend && API_PORT=3100 npm start
```

To run it as in production, with Express serving the build:

```bash
cd frontend && npm run build
cd ../server && node server.js      # http://localhost:3000
```

### Environment variables

Read from the environment or from `server/.env`.

| Variable | Default | Description |
|----------|---------|-------------|
| `GEMINI_API_KEY` | none | Without it the server runs in demo mode |
| `PORT` | `3000` | Server port |

### Tests

```bash
cd server && npm test
cd frontend && npm test -- --watch=false --browsers=ChromeHeadless
```

---

## Known limitations

- Conversations live in server memory. After a restart the browser still shows the consultation, but the Doctor has forgotten it and the demo sequence starts again from 64.
- Detection of serious symptoms is a safety net for a comedy, not a triage tool: it can miss cases.
- The PostgreSQL layer under `server/database/` is unused code from the original project.
