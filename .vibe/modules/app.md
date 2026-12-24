# Module: app
**Role:** Application entry point: starts the theme, awaits `initAppI18n()`, then mounts the launch screen until a first lifebar loads and the workspace shell for the rest of the session (`modules/shell.md`), built on the shared `web-ui-kit` design system, with a plain error message if the design tokens stylesheet fails to load. `renderApp` stays synchronous; a single `onLocaleChange` subscription is torn down and re-made at the top of every call.
**Files:** `src/main.ts`, `src/style.css`, `src/version.ts`
**Exports:** `appVersion: string`, `renderApp(root, version, options?)`, `designTokensLoaded(target?): boolean`, `RenderAppOptions`
**Depends on:** `@openkakutou/web-ui-kit` (external), `modules/input.md`, `modules/document.md`, `modules/shell.md`, `modules/i18n.md`
