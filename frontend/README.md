# FlowForge frontend

From the repository root, run:

```sh
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Use Node.js 22.13+ or 24 LTS with npm. Start the team API as described in the repository README and open http://localhost:3000/console. The frontend connects to http://localhost:8080 by default. Set `NEXT_PUBLIC_API_URL` if the API runs elsewhere. For an offline UI rehearsal, set `NEXT_PUBLIC_USE_MOCKS=true` in `.env.local` and restart Next.js. Rebuild production bundles after changing public settings.

Use the portal menu for the floor map, dispatch, exceptions, metrics, and workforce. Select an order number to inspect its lines. The board pages through the newest 200 orders returned by the API. The workforce list pages through up to 500 workers.

Run `npm test` for component tests, `npm run lint` for ESLint and `npm run build` for a production build.
