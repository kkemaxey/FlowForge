---
name: FlowForge frontend
description: Maintain and verify the FlowForge warehouse portal.
---

Work in frontend/. Read frontend/AGENTS.md before editing Next.js routes. Use the existing API client and check the corresponding response schema before changing a data adapter. Use live API data by default and keep offline fixtures behind NEXT_PUBLIC_USE_MOCKS.

For a component change, check the keyboard path, narrow viewport, and loading, empty, and failure states. Add an interaction test when the user flow changes. From frontend/, run npm test, npm run lint, and npm run build. Report which checks used fixtures and which used a running API.
