# Building a Modern TypeScript Monorepo

## Complete step-by-step guide: Node.js, Fastify, React, pnpm, Turborepo, testing, Docker and GitHub Actions

## 1. Architecture and technology decisions

We will create a monorepo containing a backend application, a frontend application and a shared package.

The proposed stack:

| Concern                | Technology              | Purpose                             |
| ---------------------- | ----------------------- | ----------------------------------- |
| Runtime                | Node.js 26 LTS          | Backend execution                   |
| Language               | TypeScript              | Static typing                       |
| Package manager        | pnpm                    | Dependency and workspace management |
| Monorepo orchestration | Turborepo               | Task execution and caching          |
| Backend                | Fastify                 | HTTP API                            |
| Frontend               | React 19                | User interface                      |
| Frontend tooling       | Vite                    | Development server and bundling     |
| Linting                | ESLint                  | Static code analysis                |
| Formatting             | Prettier                | Consistent formatting               |
| Testing                | Vitest                  | Unit and integration tests          |
| Frontend testing       | Testing Library + jsdom | Component testing                   |
| Containers             | Docker + Docker Compose | Deployment and orchestration        |
| CI                     | GitHub Actions          | Automated quality checks            |

### Why this combination?

**pnpm** provides native workspace functionality, dependency isolation and efficient dependency storage.

**Turborepo** handles relationships between applications and packages. It can execute independent tasks concurrently and cache build outputs.

**Fastify** provides an extensible backend framework with built-in logging, schema validation, serialization and TypeScript support.

**Vite** provides a fast development server with Hot Module Replacement (HMR), including React Fast Refresh.

**Vitest** integrates naturally with Vite and supports both Node.js and frontend testing.

**ESLint and Prettier** have separate responsibilities: ESLint detects code problems, while Prettier handles formatting.

An important architectural decision: we will not share application internals between the frontend and backend. We will share only explicitly defined contracts.

---

# PART I — INITIALIZE THE MONOREPO

## 2. Install prerequisites

Install Node.js 26 LTS.

Verify the installation:

```bash
node --version
npm --version
```

Install pnpm:

```bash
npm install --global pnpm@12.27.0
```

Verify:

```bash
pnpm --version
```

We explicitly install pnpm rather than relying on Corepack. Corepack was removed from the Node.js distribution starting with Node.js 25.

The repository will also pin its package manager version, ensuring that developers and CI use the same version.

## 3. Create the repository

Initialize the project:

```bash
mkdir acme-platform
cd acme-platform

git init

mkdir -p \
  apps/api/src/modules/health \
  apps/web/src/features/health \
  apps/web/src/test \
  packages/contracts/src \
  .github/workflows
```

The proposed structure is:

```text
acme-platform/
│
├── apps/
│   ├── api/
│   │   ├── src/
│   │   │   ├── modules/
│   │   │   │   └── health/
│   │   │   ├── app.ts
│   │   │   └── server.ts
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   └── web/
│       ├── src/
│       │   ├── features/
│       │   ├── test/
│       │   ├── App.tsx
│       │   └── main.tsx
│       ├── Dockerfile
│       ├── index.html
│       └── package.json
│
├── packages/
│   └── contracts/
│       ├── src/
│       │   └── index.ts
│       ├── package.json
│       └── tsconfig.json
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
├── tsconfig.base.json
├── turbo.json
├── eslint.config.mjs
├── prettier.config.mjs
├── .gitignore
└── .dockerignore
```

The directory responsibilities are:

- `apps/api`: Backend application.
- `apps/web`: Frontend application.
- `packages/contracts`: Shared types and API contracts.

This structure allows applications to evolve independently while sharing selected code.

## 4. Initialize the root package

Create the root `package.json`:

```json
{
  "name": "@acme/platform",
  "private": true,
  "type": "module",
  "packageManager": "pnpm@12.27.0",
  "engines": {
    "node": ">=26 <2
  },
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "lint": "turbo run lint",
    "typecheck": "turbo run typecheck",
    "test": "turbo run test",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "check": "pnpm format:check && turbo run lint typecheck test build"
  }
}
```

Some important details:

- `private: true` prevents accidentally publishing the root workspace.
- `type: module` establishes ECMAScript Modules as the default module system.
- `packageManager` pins pnpm.
- `engines` establishes the supported Node.js version.
- Root scripts provide a common interface for the entire repository.

You should run repository-wide commands from the root rather than entering each application individually.

## 5. Configure pnpm workspaces

Create `pnpm-workspace.yaml`:

```yaml
packages:
  - apps/*
  - packages/*
```

This tells pnpm which directories contain independent packages.

Each directory matching these patterns must have its own `package.json`.

Create the initial API package manifest:

`apps/api/package.json`

```json
{
  "name": "@acme/api",
  "private": true,
  "type": "module",
  "files": ["dist"],
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc -p tsconfig.build.json",
    "start": "node dist/server.js",
    "lint": "eslint src",
    "typecheck": "tsc --noEmit -p tsconfig.json",
    "test": "vitest run"
  }
}
```

Create the frontend manifest:

`apps/web/package.json`

```json
{
  "name": "@acme/web",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite --host 0.0.0.0",
    "build": "vite build",
    "preview": "vite preview --host 0.0.0.0",
    "lint": "eslint src vite.config.ts",
    "typecheck": "tsc --noEmit -p tsconfig.json",
    "test": "vitest run"
  }
}
```

Create the contracts manifest:

`packages/contracts/package.json`

```json
{
  "name": "@acme/contracts",
  "private": true,
  "type": "module",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "types": "./dist/index.d.ts"
    }
  },
  "files": ["dist"],
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "lint": "eslint src"
  }
}
```

The contracts package will generate TypeScript declaration files rather than a runtime JavaScript library. This is appropriate because the examples will use it strictly for type imports.

## 6. Install dependencies

Install root development tools:

```bash
pnpm add -Dw \
  turbo \
  typescript \
  eslint \
  @eslint/js \
  typescript-eslint \
  globals \
  eslint-plugin-react-hooks \
  prettier
```

Install backend dependencies:

```bash
pnpm --filter @acme/api add fastify

pnpm --filter @acme/api add -D \
  tsx \
  typescript \
  @types/node \
  vitest \
  @acme/contracts@workspace:*
```

Install frontend dependencies:

```bash
pnpm --filter @acme/web add \
  react@latest \
  react-dom@latest

pnpm --filter @acme/web add -D \
  vite \
  @vitejs/plugin-react \
  typescript \
  @types/node \
  @types/react \
  @types/react-dom \
  vitest \
  jsdom \
  @testing-library/react \
  @testing-library/jest-dom \
  @acme/contracts@workspace:*
```

Install TypeScript in the contracts package:

```bash
pnpm --filter @acme/contracts add -D typescript
```

The `workspace:*` protocol explicitly tells pnpm that the dependency must resolve to a local package in the monorepo.

Finally:

```bash
pnpm install
```

Commit the generated `pnpm-lock.yaml`.

**Important:** Use pnpm consistently throughout the repository. Avoid mixing npm, Yarn and pnpm installation commands.

---

# PART II — TYPESCRIPT CONFIGURATION

## 7. Create a shared TypeScript configuration

The root configuration should define common compiler rules.

Create `tsconfig.base.json`:

```json
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "forceConsistentCasingInFileNames": true,
    "skipLibCheck": true,
    "verbatimModuleSyntax": true,
    "esModuleInterop": true,
    "allowSyntheticDefaultImports": true
  }
}
```

These settings establish consistent compiler behavior.

Some particularly important options:

**strict**

Enables strict type checking.

**noUncheckedIndexedAccess**

Makes indexed access safer by accounting for potentially missing array elements and object properties.

**exactOptionalPropertyTypes**

Distinguishes between an optional property and a property explicitly assigned `undefined`.

**verbatimModuleSyntax**

Encourages explicit separation between runtime imports and type-only imports.

For example:

```typescript
import type { HealthResponse } from "@acme/contracts";
```

This import is removed during JavaScript compilation.

## 8. Configure the contracts package

Create `packages/contracts/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",

    "rootDir": "src",
    "outDir": "dist",

    "composite": true,
    "declaration": true,
    "declarationMap": true,
    "emitDeclarationOnly": true,
    "tsBuildInfoFile": "dist/tsconfig.tsbuildinfo"
  },
  "include": ["src/**/*.ts"]
}
```

This package uses declaration-only compilation.

The build generates:

```text
packages/contracts/
├── src/
│   └── index.ts
└── dist/
    └── index.d.ts
```

This is important because dependent applications can resolve types from the generated declaration file without importing the original TypeScript implementation into their compilation output.

## 9. Configure the API TypeScript projects

Create `apps/api/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "types": ["node"],
    "noEmit": true
  },
  "include": ["src/**/*.ts"]
}
```

Create `apps/api/tsconfig.build.json`:

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "noEmit": false,
    "rootDir": "src",
    "outDir": "dist",
    "sourceMap": true
  },
  "exclude": ["dist", "node_modules", "src/**/*.test.ts"]
}
```

The separation is intentional:

- `tsconfig.json` is used for type checking.
- `tsconfig.build.json` is used to generate production JavaScript.

We use `NodeNext` because the backend runs directly on Node.js with ESM.

Notice that relative imports in the backend will use `.js` extensions even though the source files are `.ts`.

For example:

```typescript
import { buildApp } from "./app.js";
```

This is the correct convention for this Node.js ESM compilation setup.

## 10. Configure the frontend TypeScript project

Create `apps/web/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "noEmit": true,
    "types": ["vite/client", "vitest/globals", "node"]
  },
  "include": ["src", "vite.config.ts"]
}
```

The frontend uses `Bundler` resolution because Vite handles module bundling.

Unlike the API, the frontend does not need TypeScript to emit JavaScript. Vite handles that responsibility.

---

# PART III — MODULAR APPLICATION DEVELOPMENT

## 11. Create the shared contracts

Create `packages/contracts/src/index.ts`:

```typescript
export interface HealthResponse {
  status: "ok";
  timestamp: string;
}
```

This interface represents the expected response from the health endpoint.

Both applications can consume this type.

Backend:

```typescript
import type { HealthResponse } from "@acme/contracts";
```

Frontend:

```typescript
import type { HealthResponse } from "@acme/contracts";
```

Do not use this package as a dumping ground for miscellaneous utilities.

A good shared package should contain stable concepts that genuinely need to be shared.

Examples include:

- API request and response contracts.
- Shared enums.
- Public event payloads.
- Cross-application identifiers.

Avoid importing database entities, repositories, backend services or internal domain models into the frontend.

## 12. Structure the backend by feature

A maintainable backend should be organized around business capabilities rather than exclusively around technical categories.

For example:

```text
apps/api/src/
│
├── modules/
│   ├── health/
│   │   ├── health.routes.ts
│   │   ├── health.service.ts
│   │   └── health.routes.test.ts
│   │
│   ├── users/
│   │   ├── users.routes.ts
│   │   ├── users.service.ts
│   │   ├── users.repository.ts
│   │   └── users.schemas.ts
│   │
│   └── payments/
│       ├── payments.routes.ts
│       ├── payments.service.ts
│       ├── payments.repository.ts
│       └── payments.schemas.ts
│
├── app.ts
└── server.ts
```

Each module should contain the functionality related to its particular feature.

For larger applications, a module can contain additional layers:

- Domain: Business rules and entities.
- Application: Use cases and orchestration.
- Infrastructure: Persistence and external integrations.
- Presentation: HTTP routes and request handling.

Do not introduce all these layers merely to satisfy a folder structure. Add them when the complexity of the feature justifies them.

## 13. Implement the Fastify application

Create `apps/api/src/modules/health/health.routes.ts`:

```typescript
import type { FastifyPluginAsync } from "fastify";
import type { HealthResponse } from "@acme/contracts";

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get<{ Reply: HealthResponse }>(
    "/api/health",
    {
      schema: {
        response: {
          200: {
            type: "object",
            properties: {
              status: {
                type: "string",
                enum: ["ok"],
              },
              timestamp: {
                type: "string",
              },
            },
            required: ["status", "timestamp"],
            additionalProperties: false,
          },
        },
      },
    },
    async () => {
      return {
        status: "ok",
        timestamp: new Date().toISOString(),
      };
    },
  );
};
```

Fastify uses JSON Schema to describe the expected response structure.

This provides runtime response serialization and complements TypeScript's compile-time checking.

Create `apps/api/src/app.ts`:

```typescript
import Fastify from "fastify";
import { healthRoutes } from "./modules/health/health.routes.js";

export function buildApp() {
  const app = Fastify({
    logger:
      process.env.NODE_ENV === "test"
        ? false
        : {
            level: process.env.LOG_LEVEL ?? "info",
          },
  });

  app.register(healthRoutes);

  return app;
}
```

Notice that the Fastify instance is created in a separate function.

This makes it possible to:

- Reuse the application in tests.
- Register different modules.
- Configure plugins.
- Avoid starting an HTTP listener when running tests.

Create `apps/api/src/server.ts`:

```typescript
import { buildApp } from "./app.js";

const app = buildApp();

const port = Number(process.env.PORT ?? "3000");
const host = process.env.HOST ?? "127.0.0.1";

try {
  await app.listen({ port, host });
} catch (error) {
  app.log.error(error);
  await app.close();
  process.exitCode = 1;
}
```

The server bootstrap is now independent of application composition.

This distinction becomes increasingly important as the backend grows.

## 14. Structure the React application by feature

Use feature-oriented organization instead of placing every component into a global components directory.

For example:

```text
apps/web/src/
│
├── app/
│   └── providers/
│
├── features/
│   ├── authentication/
│   ├── payments/
│   └── health/
│       ├── components/
│       │   └── HealthStatus.tsx
│       └── health.api.ts
│
├── shared/
│   ├── components/
│   ├── hooks/
│   └── utilities/
│
├── test/
│   └── setup.ts
│
├── App.tsx
├── main.tsx
└── styles.css
```

The frontend should follow a similar principle to the backend: keep functionality close to the feature that owns it.

Create `apps/web/src/features/health/health.api.ts`:

```typescript
import type { HealthResponse } from "@acme/contracts";

export async function getHealth(): Promise<HealthResponse> {
  const response = await fetch("/api/health");

  if (!response.ok) {
    throw new Error(`Health check failed: ${response.status}`);
  }

  return (await response.json()) as HealthResponse;
}
```

This file encapsulates communication with the health endpoint.

For production applications, consider runtime validation of external JSON responses using a schema library such as Zod. Type assertions alone do not validate incoming data.

Create `apps/web/src/features/health/components/HealthStatus.tsx`:

```tsx
import { useEffect, useState } from "react";
import { getHealth } from "../health.api.js";

export function HealthStatus() {
  const [message, setMessage] = useState("Checking API...");

  useEffect(() => {
    let active = true;

    getHealth()
      .then(({ status }) => {
        if (active) {
          setMessage(`API: ${status}`);
        }
      })
      .catch(() => {
        if (active) {
          setMessage("API unavailable");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return <p role="status">{message}</p>;
}
```

Create `apps/web/src/App.tsx`:

```tsx
import { HealthStatus } from "./features/health/components/HealthStatus";

export function App() {
  return (
    <main>
      <h1>Monorepo Starter</h1>
      <HealthStatus />
    </main>
  );
}
```

Create `apps/web/src/main.tsx`:

```tsx
import { createRoot } from "react-dom/client";
import { App } from "./App";
import "./styles.css";

const container = document.getElementById("root");

if (!container) {
  throw new Error("Root element not found");
}

createRoot(container).render(<App />);
```

Create `apps/web/index.html`:

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Monorepo Starter</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

---

# PART IV — LOCAL DEVELOPMENT AND AUTOMATIC REFRESH

## 15. Configure Vite

Create `apps/web/vite.config.ts`:

```typescript
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],

  server: {
    host: "0.0.0.0",
    port: 5173,
    strictPort: true,

    proxy: {
      "/api": {
        target: "http://127.0.0.1:3000",
        changeOrigin: true,
      },
    },
  },

  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
```

The proxy is important.

When the frontend makes a request to:

```typescript
fetch("/api/health");
```

Vite forwards that request to:

```text
http://127.0.0.1:3000/api/health
```

This avoids hardcoding the backend origin throughout the frontend and simplifies local development.

The React plugin provides Fast Refresh.

Changes to React components can be reflected in the browser without requiring a complete page reload.

## 16. Configure automatic backend refresh

The API package already contains:

```json
{
  "dev": "tsx watch src/server.ts"
}
```

`tsx` executes TypeScript directly and monitors files for changes.

When a backend source file changes, the process restarts automatically.

The alternative is compiling TypeScript with `tsc --watch` and restarting Node separately. For this starter, `tsx watch` requires less configuration.

## 17. Configure Turborepo

Create `turbo.json`:

```json
{
  "$schema": "https://turborepo.dev/schema.json",
  "tasks": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", "build/**"]
    },
    "test": {
      "dependsOn": ["^build"],
      "outputs": ["coverage/**"]
    },
    "lint": {
      "outputs": []
    },
    "typecheck": {
      "dependsOn": ["^build"],
      "outputs": []
    },
    "dev": {
      "dependsOn": ["^build"],
      "cache": false,
      "persistent": true
    }
  }
}
```

Understanding this configuration is essential.

`dependsOn: ["^build"]` tells Turbo to build workspace dependencies before building the current package.

For example:

```text
contracts
    |
    ├── api
    |
    └── web
```

Both applications depend on contracts.

Therefore, Turbo builds contracts before running dependent application builds and type checks.

`outputs` tells Turbo which generated files should be cached.

`persistent: true` identifies development processes that remain running.

`cache: false` prevents Turbo from trying to cache long-running development servers.

## 18. Start the entire repository

From the root:

```bash
pnpm dev
```

The expected behavior:

```text
Fastify API:  http://localhost:3000
React + Vite: http://localhost:5173
```

Test the backend:

```bash
curl http://localhost:3000/api/health
```

Expected response:

```json
{
  "status": "ok",
  "timestamp": "2026-12-08T12:00:00.000Z"
}
```

Open the frontend and verify that it displays:

```text
Monorepo Starter

API: ok
```

Now modify a React component. The browser should update automatically.

Modify an API route. The backend should restart automatically.

You now have a unified local development workflow.

---

# PART V — LINTING AND FORMATTING

## 19. Configure ESLint

ESLint will be responsible for detecting coding problems and enforcing selected conventions.

Create `eslint.config.mjs` at the repository root:

```javascript
import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";
import reactHooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/coverage/**",
      ".turbo/**",
    ],
  },

  js.configs.recommended,

  ...tseslint.configs.recommended,

  {
    files: ["**/*.config.{js,mjs,cjs,ts}", "eslint.config.mjs"],
    languageOptions: {
      globals: globals.node,
    },
  },

  {
    files: ["apps/api/**/*.ts", "packages/contracts/**/*.ts"],
    languageOptions: {
      globals: globals.node,
    },
  },

  {
    files: ["apps/web/**/*.{ts,tsx}"],
    languageOptions: {
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
    },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
    },
  },
);
```

The configuration:

- Applies recommended JavaScript rules.
- Applies recommended TypeScript rules.
- Provides Node.js globals to backend files.
- Provides browser globals to frontend files.
- Applies React Hooks rules to React components.

Flat configuration is the modern ESLint configuration format.

## 20. Configure Prettier

Create `prettier.config.mjs`:

```javascript
export default {
  semi: true,
  singleQuote: true,
  trailingComma: "all",
  printWidth: 100,
};
```

Create `.prettierignore`:

```text
node_modules
dist
coverage
.turbo
pnpm-lock.yaml
```

Now formatting can be executed from the repository root:

```bash
pnpm format
```

Check formatting without changing files:

```bash
pnpm format:check
```

The distinction matters:

- Linting checks code quality.
- Formatting enforces presentation.
- Type checking validates type correctness.

These are separate quality checks and should remain separate.

---

# PART VI — TESTING

## 21. Backend testing with Vitest

Create `apps/api/vitest.config.ts`:

```typescript
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    clearMocks: true,
  },
});
```

Create `apps/api/src/modules/health/health.routes.test.ts`:

```typescript
import { describe, expect, it } from "vitest";
import { buildApp } from "../../app.js";

describe("GET /api/health", () => {
  it("should return a successful health response", async () => {
    const app = buildApp();

    try {
      const response = await app.inject({
        method: "GET",
        url: "/api/health",
      });

      expect(response.statusCode).toBe(200);

      expect(response.json()).toEqual(
        expect.objectContaining({
          status: "ok",
        }),
      );
    } finally {
      await app.close();
    }
  });
});
```

An important Fastify feature is `inject()`.

It allows you to test HTTP routes without creating a real network listener.

This makes integration tests faster and easier to isolate.

It is especially useful for testing:

- HTTP response codes.
- Request validation.
- Authentication.
- Authorization.
- Error handling.
- Serialization.

For more complex applications, separate tests into:

**Unit tests:** Individual functions, services and domain logic.

**Integration tests:** Modules interacting with databases, HTTP clients or other infrastructure.

**End-to-end tests:** Complete user workflows through the application.

## 22. Frontend testing

Create `apps/web/src/test/setup.ts`:

```typescript
import "@testing-library/jest-dom/vitest";
```

Create `apps/web/src/App.test.tsx`:

```tsx
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { render, screen } from "@testing-library/react";
import { App } from "./App";

describe("App", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          status: "ok",
          timestamp: "2026-12-08T12:00:00.000Z",
        }),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the application heading", () => {
    render(<App />);

    expect(
      screen.getByRole("heading", {
        name: "Monorepo Starter",
      }),
    ).toBeInTheDocument();
  });

  it("displays the API health status", async () => {
    render(<App />);

    expect(await screen.findByRole("status")).toHaveTextContent("API: ok");
  });
});
```

The test mocks the API request so that the component can be tested independently of a running backend.

This is important because frontend tests should not depend on external infrastructure unless the purpose of the test specifically requires it.

## 23. Execute tests

Run all tests:

```bash
pnpm test
```

Run only API tests:

```bash
pnpm --filter @acme/api test
```

Run only frontend tests:

```bash
pnpm --filter @acme/web test
```

For an evolving system, introduce coverage reporting:

```bash
pnpm --filter @acme/api exec vitest run --coverage
```

Add coverage thresholds as the project's testing maturity increases.

Do not use coverage percentage as the only measure of testing quality. A well-designed test should verify meaningful behavior, not merely execute lines of code.

---

# PART VII — DOCKER

## 24. Dockerization strategy

We will create separate production images.

```text
Docker
│
├── API container
│   └── Node.js + Fastify
│
└── Web container
    └── Nginx + static React assets
```

This is preferable to running development servers in production.

The API runs using Node.js. The frontend is compiled into static assets and served through Nginx.

The resulting deployment has independent application containers.

## 25. Create the API Dockerfile

Create `apps/api/Dockerfile`:

```dockerfile
FROM node:26-alpine AS build

WORKDIR /repo

RUN npm install --global pnpm@12.27.0

# Copy workspace metadata first to improve dependency caching.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./

COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json

RUN pnpm install --frozen-lockfile

# Copy source code.
COPY . .

# Build the API and its workspace dependencies.
RUN pnpm --filter @acme/api... build

# Produce an isolated production deployment.
RUN pnpm --filter @acme/api --prod deploy /prod/api


FROM node:26-alpine AS runner

ENV NODE_ENV=production

WORKDIR /app

COPY --from=build --chown=node:node /prod/api/ ./

USER node

EXPOSE 3000

CMD ["node", "dist/server.js"]
```

Important details:

**Multi-stage builds**

The first stage installs development dependencies and compiles the application.

The second stage contains the isolated production application and its production dependencies.

**Dependency caching**

Package manifests are copied before source files. Changes to application source therefore do not necessarily invalidate the dependency installation layer.

**pnpm deploy**

The deploy command generates a portable package containing the application and its production dependencies.

**Non-root execution**

The final container uses the existing `node` user rather than running the application as root.

This reduces the privileges available to a compromised application.

## 26. Create the frontend Dockerfile

Create `apps/web/Dockerfile`:

```dockerfile
FROM node:26-alpine AS build

WORKDIR /repo

RUN npm install --global pnpm@12.27.0

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./

COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY packages/contracts/package.json packages/contracts/package.json

RUN pnpm install --frozen-lockfile

COPY . .

RUN pnpm --filter @acme/web... build


FROM nginx:alpine AS runner

COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /repo/apps/web/dist /usr/share/nginx/html

EXPOSE 80
```

The first stage compiles React.

The second stage serves the generated static assets through Nginx.

## 27. Configure Nginx

Create `apps/web/nginx.conf`:

```nginx
server {
    listen 80;

    server_name _;

    root /usr/share/nginx/html;

    index index.html;

    location /api/ {
        proxy_pass http://api:3000;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

The `/api/` location forwards API traffic to the backend container.

The second location supports React client-side routing.

An important detail: `proxy_pass http://api:3000;` intentionally has no trailing slash. This preserves the original API request URI.

## 28. Configure Docker Compose

Create `compose.yaml` at the repository root:

```yaml
services:
  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile

    environment:
      NODE_ENV: production
      PORT: 3000
      HOST: 0.0.0.0

    expose:
      - "3000"

    healthcheck:
      test:
        [
          "CMD",
          "node",
          "-e",
          "fetch('http://127.0.0.1:3000/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))",
        ]
      interval: 10s
      timeout: 5s
      retries: 5
      start_period: 10s

  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile

    ports:
      - "8080:80"

    depends_on:
      api:
        condition: service_healthy
```

The Compose configuration:

- Builds both application images.
- Starts the API.
- Checks API health.
- Starts the frontend once the API is healthy.
- Exposes the frontend on port 8080.

Notice that the API listens on `0.0.0.0` in Docker. Containers must listen on an interface accessible through their container network.

## 29. Configure Docker exclusions

Create `.dockerignore`:

```text
.git
node_modules
**/node_modules
dist
**/dist
coverage
**/coverage
.turbo
.env
.env.*
!.env.example
.DS_Store
```

This prevents unnecessary files from entering the Docker build context.

## 30. Run the Docker environment

From the repository root:

```bash
docker compose up --build
```

Open:

```text
http://localhost:8080
```

Verify that the frontend can communicate with the API through Nginx.

To stop everything:

```bash
docker compose down
```

The native development workflow remains `pnpm dev`. The Compose configuration above is intended for running the production-style containers.

---

# PART VIII — GITHUB ACTIONS

## 31. Define CI responsibilities

The CI pipeline should verify that every proposed change:

1. Installs dependencies correctly.
2. Passes formatting checks.
3. Passes linting.
4. Passes TypeScript checks.
5. Passes automated tests.
6. Builds the applications.
7. Produces valid Docker images.

These checks should execute automatically when someone opens a pull request or pushes changes to the main branch.

## 32. Create the GitHub Actions workflow

Create `.github/workflows/ci.yml`:

```yaml
name: CI

on:
  push:
    branches:
      - main

  pull_request:

permissions:
  contents: read

concurrency:
  group: ${{ github.workflow }}-${{ github.ref }}
  cancel-in-progress: true

jobs:
  quality:
    name: Quality checks and build

    runs-on: ubuntu-latest

    steps:
      - name: Checkout repository
        uses: actions/checkout@v7

      - name: Install pnpm
        uses: pnpm/action-setup@v6
        with:
          version: 12.27.0

      - name: Configure Node.js
        uses: actions/setup-node@v7
        with:
          node-version: 26
          cache: pnpm

      - name: Install dependencies
        run: pnpm install --frozen-lockfile

      - name: Run quality checks
        run: pnpm check

      - name: Build API Docker image
        run: |
          docker build \
            -f apps/api/Dockerfile \
            -t acme-api:${{ github.sha }} .

      - name: Build frontend Docker image
        run: |
          docker build \
            -f apps/web/Dockerfile \
            -t acme-web:${{ github.sha }} .
```

### Why this configuration?

**Node.js setup**

The pipeline uses the same major Node.js version as local development.

**pnpm setup**

The package manager is explicitly pinned to the repository's version.

**Dependency caching**

`setup-node` caches package-manager data using the pnpm lockfile.

**Frozen lockfile**

`--frozen-lockfile` prevents CI from silently modifying dependency resolution.

**Quality checks**

The root `check` command executes the quality tasks across the workspace.

**Docker image builds**

The pipeline verifies that both applications can be containerized.

It does not automatically publish images or deploy applications. Those operations should be introduced in a separate deployment workflow.

For stronger supply-chain security, pin GitHub Actions to verified full commit SHAs rather than relying only on mutable major-version tags.

## 33. Recommended branch workflow

A practical workflow:

```text
feature/new-payment
        |
        v
    Pull Request
        |
        v
    GitHub Actions
        |
        ├── Formatting
        ├── Linting
        ├── Type checking
        ├── Tests
        ├── Application builds
        └── Docker builds
                |
                v
          Review and approval
                |
                v
           Merge to main
                |
                v
         Deployment workflow
```

Protect the main branch by requiring the CI workflow to succeed before merging.

---

# PART IX — FINAL CONFIGURATION AND VERIFICATION

## 34. Add the Git ignore rules

Create `.gitignore`:

```text
node_modules/
dist/
coverage/
.turbo/

.env
.env.*
!.env.example

.DS_Store

*.log
```

Do not commit secrets, generated build artifacts or local dependency directories.

## 35. Verify the available commands

The root package now exposes a consistent command interface.

| Command             | Responsibility                        |
| ------------------- | ------------------------------------- |
| `pnpm dev`          | Run API and frontend concurrently     |
| `pnpm build`        | Build all workspace applications      |
| `pnpm lint`         | Run ESLint                            |
| `pnpm typecheck`    | Check TypeScript                      |
| `pnpm test`         | Execute tests                         |
| `pnpm format`       | Format repository files               |
| `pnpm format:check` | Verify formatting                     |
| `pnpm check`        | Execute all quality checks and builds |

You should be able to operate the whole repository without manually entering individual directories.

## 36. Perform the initial verification

Execute the following sequence:

```bash
# Install dependencies
pnpm install

# Build packages and applications
pnpm build

# Run TypeScript checks
pnpm typecheck

# Run ESLint
pnpm lint

# Run automated tests
pnpm test

# Check formatting
pnpm format:check

# Execute the complete CI-equivalent workflow
pnpm check
```

Then start local development:

```bash
pnpm dev
```

Finally, test the Docker deployment:

```bash
docker compose up --build
```

At this point, the repository has a working foundation for continued development.

---

# PART X — HOW TO EVOLVE THE ARCHITECTURE

## 37. Introduce additional packages when justified

Do not create a package for every reusable function.

Introduce packages when there is a meaningful architectural boundary.

For example:

```text
packages/
│
├── contracts/
│   ├── src/
│   └── package.json
│
├── ui/
│   ├── src/
│   └── package.json
│
├── database/
│   ├── src/
│   └── package.json
│
├── config-eslint/
│
└── config-typescript/
```

Possible responsibilities:

**contracts**

Shared API contracts, DTOs and public event definitions.

**ui**

Reusable React components, design system and frontend primitives.

**database**

Shared database client configuration or database-related infrastructure, provided it does not introduce backend implementation dependencies into the frontend.

**config-eslint**

Shared ESLint configuration.

**config-typescript**

Shared TypeScript configuration.

Each package should have a specific reason to exist.

## 38. Establish dependency direction

A healthy dependency structure should look like this:

```text
             Contracts
             /       \
            /         \
           v           v
        Backend      Frontend
           |
           v
        Domain
           |
           v
       Application
           |
           v
      Infrastructure
```

The diagram represents conceptual dependencies, not an instruction to import everything directly.

The most important principles are:

- The frontend must not depend on backend internals.
- Domain logic should not depend on Fastify.
- Application use cases should not depend directly on HTTP infrastructure.
- Infrastructure should implement interfaces defined by the application or domain where appropriate.
- Shared contracts should remain independent of application-specific implementation details.

## 39. Introduce additional testing layers

As the application grows, evolve the testing architecture:

| Layer               | Examples                          | Tooling                 |
| ------------------- | --------------------------------- | ----------------------- |
| Unit                | Services, utilities, domain rules | Vitest                  |
| Backend integration | Routes, database, repositories    | Vitest + Fastify Inject |
| Frontend component  | Components and interactions       | Testing Library         |
| End-to-end          | Complete user workflows           | Playwright              |
| Performance         | Load and stress testing           | k6                      |

Avoid making every test an end-to-end test.

The majority of business logic should be testable without requiring a complete running system.

## 40. Optimize large monorepos

For small and medium projects, the configuration above is sufficient.

As the repository grows, consider:

**Turborepo remote caching**

Share build outputs between developers and CI environments.

**Turborepo pruning**

Use `turbo prune` to create application-specific Docker build contexts, reducing unnecessary dependency installation and rebuilds.

**TypeScript project references**

Use more explicit TypeScript dependency graphs and incremental compilation for larger package collections.

**Dependency catalogs**

Use pnpm catalogs to centralize shared dependency version ranges across workspace packages.

**Changesets**

Introduce Changesets when independently versioned and published packages become necessary.

**Deployment separation**

Build and deploy the API and frontend independently instead of requiring every change to deploy the entire repository.

---

# Final checklist

Use this checklist to assess the initialization.

- [ ] Node.js version is standardized.
- [ ] pnpm version is pinned.
- [ ] Workspace configuration is established.
- [ ] Root scripts are configured.
- [ ] Turborepo manages the task graph.
- [ ] API and frontend are independent applications.
- [ ] Shared contracts are isolated.
- [ ] TypeScript configurations are separated by application.
- [ ] ESM is configured consistently.
- [ ] Fastify supports automatic backend restarts.
- [ ] Vite supports React Fast Refresh.
- [ ] Frontend development requests are proxied to the API.
- [ ] ESLint is configured.
- [ ] Prettier is configured.
- [ ] Backend tests use Fastify injection.
- [ ] Frontend tests use Testing Library.
- [ ] Docker images use multi-stage builds.
- [ ] API container runs as a non-root user.
- [ ] Nginx serves the frontend and proxies API traffic.
- [ ] Docker Compose orchestrates the applications.
- [ ] GitHub Actions runs quality checks.
- [ ] GitHub Actions builds both Docker images.
- [ ] The lockfile is committed.

# Official documentation

- Node.js releases: [https://nodejs.org/en/about/previous-releases](https://nodejs.org/en/about/previous-releases)
- pnpm workspaces: [https://pnpm.io/workspaces](https://pnpm.io/workspaces)
- pnpm deploy: [https://pnpm.io/cli/deploy](https://pnpm.io/cli/deploy)
- Turborepo: [https://turborepo.dev/docs](https://turborepo.dev/docs)
- Fastify: [https://fastify.dev/docs/latest/](https://fastify.dev/docs/latest/)
- TypeScript: [https://www.typescriptlang.org/docs/](https://www.typescriptlang.org/docs/)
- React: [https://react.dev/](https://react.dev/)
- Vite: [https://vite.dev/guide/](https://vite.dev/guide/)
- Vitest: [https://vitest.dev/guide/](https://vitest.dev/guide/)
- ESLint: [https://eslint.org/docs/latest/](https://eslint.org/docs/latest/)
- Prettier: [https://prettier.io/docs/](https://prettier.io/docs/)
- Docker: [https://docs.docker.com/](https://docs.docker.com/)
- GitHub Actions: [https://docs.github.com/en/actions](https://docs.github.com/en/actions)
