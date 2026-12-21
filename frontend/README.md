# AiPocondriaco: frontend

Angular 17 app with standalone components and signals. For features, API and deployment see the [root README](../README.md).

## Commands

| Command | Description |
|---------|-------------|
| `npm start` | Dev server on `http://localhost:4200` |
| `npm run build` | Production build into `dist/frontend/browser` |
| `npm run watch` | Development build in watch mode |
| `npm test` | Unit tests with Karma and Jasmine |

## Backend

The dev server forwards `/prompts` to the Express API in `../server`, on `http://localhost:3000` unless `API_PORT` says otherwise (`proxy.conf.js`):

```bash
API_PORT=3100 npm start
```

In production Express serves this build, so the API is always on the same origin. There is no login: the client creates its own session id.

## Structure

```
src/
├── app/
│   ├── core/
│   │   ├── consultation.store.ts    # state of the consultation, kept in localStorage
│   │   ├── consultation.api.ts      # HTTP client and streamed replies
│   │   ├── session.ts               # session id, sent by session.interceptor.ts
│   │   └── zones.ts                 # Spacciato, Cagionevole, Pallido, Florido
│   ├── shared/gauge/                # <app-gauge [value]="41" [swing]="true" />
│   └── pages/
│       ├── intro/                   # /
│       ├── consultation/            # /consulto
│       ├── verdict/                 # /referto
│       └── error-page/              # any other address
├── assets/                          # fonts, favicon, demo portrait
└── styles.scss                      # palette, type, .btn, .frame, .poster
```
