# AiPocondriaco — Frontend

Angular 17 app (standalone components, `application` builder) generated with Angular CLI 17.3.1.
For the full picture — architecture, API and deployment — see the [root README](../README.md).

## Commands

| Command | Description |
|---------|-------------|
| `npm start` / `ng serve` | Dev server on `http://localhost:4200` |
| `ng build` | Production build into `dist/frontend/browser` |
| `npm run watch` | Development build in watch mode |
| `npm test` | Unit tests via Karma + Jasmine |

## Backend

The app expects the Express API in `../server` to be running on `http://localhost:3000`.
There is no dev proxy: `WebService.getRadix()` points to `localhost:3000` when the host is `localhost`
and to the current origin otherwise, so in production the Express server serves this build directly.

## Structure

```
src/app/
├── pages/                       # intro, login, homepage, error-page
├── services/web.service.ts      # HTTP client + fetch-based SSE streaming
├── data.service.ts              # Italian → English profile key mapping
├── guards/auth.guard.ts         # protects /homepage
├── interceptors/                # session.interceptor.ts adds X-Session-ID
├── image-modal/                 # full-size avatar dialog
├── user-info-modal/             # extracted profile dialog
└── loading-spinner/
```
