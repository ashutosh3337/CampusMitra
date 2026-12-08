# Contributing to CampusMitra

Thank you for helping improve CampusMitra. Please keep changes minimal, well-tested, and aligned with our security and accessibility standards.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` only if you want to connect live Firebase or server-side Gemini AI classification. All variables are optional; the app runs out of the box in local demo mode.
3. Start the development server on port `3000`:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start the Express + Vite development server (`http://localhost:3000`)
- `npm run typecheck` — Run strict TypeScript checking (`tsc --noEmit`)
- `npm run lint` — Run TypeScript check and Firestore rules security lint (`eslint firestore.rules`)
- `npm test` — Run Node unit & workflow tests (`src/lib/*.test.ts`)
- `npm run test:ui` — Run Vitest + Testing Library UI component tests (`src/**/*.test.tsx`)
- `npm run audit` — Check dependencies for high/critical vulnerabilities
- `npm run build` — Build the production client bundle into `dist/`
- `npm run ci` — Run `typecheck`, `lint`, `test`, `test:ui`, and `build` sequentially

## Code Style & Testing Conventions

- Follow `.editorconfig` (UTF-8, LF line endings, 2-space indentation, trailing newline).
- Keep pure business logic in `src/lib/` with matching `*.test.ts` Node unit tests using `node:test` and `node:assert/strict` (import local modules with `.ts` extensions).
- Add UI component and hook tests as `*.test.tsx` files using `vitest` and `@testing-library/react`, asserting accessible roles, labels, and user-visible behavior.
- Never commit real API keys or secrets, and never bypass input sanitization (`src/lib/sanitize.ts`) or RBAC guards (`src/lib/rbac.ts`).

## Security Reporting

Please do not open public issues for security vulnerabilities or credential leaks. Report security findings privately to the repository maintainers with reproduction steps and affected files (such as `firestore.rules`, `server.ts`, or `src/lib/sanitize.ts`).
