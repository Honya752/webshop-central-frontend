# Webshop Central frontend

[![CI](https://github.com/Honya752/webshop-central-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/Honya752/webshop-central-frontend/actions/workflows/ci.yml)

Admin interface of Webshop Central: products, webshops, orders, wholesalers and statistics in one place.
It is a single page application that calls the REST API of the [backend](https://github.com/Honya752/webshop-central-backend),
every business rule and permission is checked there.

## Tech stack

- Angular 21 (standalone components, signals)
- PrimeNG 21 with the Aura theme
- Tailwind CSS 4
- Chart.js (dashboard charts), JsBarcode (EAN barcodes)

## Requirements

- Node.js 22 or newer, npm 11
- a running backend, by default on `http://localhost:3000` (see the backend README)

## Getting started

```bash
npm ci
npm start
```

Then open http://localhost:4200 and log in with a user of the backend.

## Backend address

| File | Used by |
|---|---|
| `src/environment.ts` | `npm start` (development) |
| `src/environment.production.ts` | `npm run build` (production) |

Change `apiUrl` if the backend runs somewhere else.

## Build

```bash
npm run build
```

The output is in `dist/webshop-central-frontend/browser`, a static site that any web server can serve.
The CI (`.github/workflows/ci.yml`) runs the same production build on every push and pull request.

## Project structure

```
src/app/
  pages/         one component per page
  layouts/       AuthLayout (login, register), MainLayout (top bar, menu, content)
  components/    reusable parts, e.g. status tags, barcode, store credentials and jobs
  services/      calls to the backend, one per area
  guards/        route guards, they mirror the backend permissions
  interceptors/  adds the JWT to the requests, logs out on 401
  types/         types of the backend requests and responses
  pipes/, validators/, utils/   money formatting, form helpers, labels
```
