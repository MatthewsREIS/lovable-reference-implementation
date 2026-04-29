# matthews-auth-graphql Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Port the nextjs-reference-implementation's Okta auth + Apollo Client umbrella provider into this vanilla React (Vite + React Router) Lovable repo. Deliver one drop-in `<MatthewsAuthGraphqlProvider>`, a `<RequireAuth>` route guard, an OIDC redirect-callback route, and a 6-card demo page that mirrors the nextjs reference's value proposition — all using primitives that already ship with the Lovable base, plus minimal new dependencies (`react-oidc-context`, `oidc-client-ts`, `@apollo/client`, `graphql`, `rxjs`).

**Architecture:** Single-runtime SPA — collapses the nextjs version's six entry points to one. `<MatthewsAuthGraphqlProvider>` composes `react-oidc-context`'s `AuthProvider` (Okta OIDC + automatic silent renew via refresh_token rotation) with Apollo Client 4's `ApolloProvider` (a three-link chain: `authLink` → `refreshLink` → `httpLink`). Token state flows from `useAuth()` into the Apollo links via a ref, mirroring the nextjs client-side pattern. Route-level access control is enforced by a `<RequireAuth>` element that wraps protected routes (replacing the nextjs `requireSession()` + edge middleware pair).

**Tech Stack:**
- Vite 5, React 18, React Router 6 — already shipped
- `react-oidc-context` 3.x + `oidc-client-ts` 3.x — new
- `@apollo/client` 4.x + `graphql` 16.x + `rxjs` 7.x — new
- `shadcn/ui` (Card, Button, Input) — already shipped under `src/components/ui/`
- Vitest 3 + `@testing-library/react` 16 + `jsdom` — already configured

---

## Public package surface

The package lives at `src/lib/matthews-auth-graphql/`. Single import path:

```ts
import {
  MatthewsAuthGraphqlProvider,
  RequireAuth,
  LoginCallback,
  useAuth,            // re-exported from react-oidc-context
} from "@/lib/matthews-auth-graphql";
```

App builders use `useQuery` / `useMutation` / `useSuspenseQuery` from `@apollo/client/react` directly. No subpath imports — there's only one runtime.

## File structure

Files this plan creates or modifies:

```
.gitignore                                       # NEW (repo currently has none)
.env.example                                     # NEW
package.json                                     # MODIFY (deps + lockfile)
vite.config.ts                                   # MODIFY (dev server port = 8080 to match redirect_uri)
README.md                                        # REWRITE
CLAUDE.md                                        # NEW (one-line @AGENTS.md import)
AGENTS.md                                        # NEW (rules for future agents)

src/lib/matthews-auth-graphql/
├── index.ts                                     # NEW — public exports
├── env.ts                                       # NEW — requiredEnv() helper
├── apollo-client.tsx                            # NEW — link chain factory + provider
├── provider.tsx                                 # NEW — umbrella <MatthewsAuthGraphqlProvider>
├── require-auth.tsx                             # NEW — <RequireAuth> route guard
├── login-callback.tsx                           # NEW — /callback route component
├── env.test.ts                                  # NEW
├── apollo-client.test.tsx                       # NEW
└── require-auth.test.tsx                        # NEW

src/graphql/
└── examples.ts                                  # NEW — gql tags for the demo page

src/components/
├── code-block.tsx                               # NEW — small <pre>-with-label primitive
├── sign-out-button.tsx                          # NEW
└── examples/
    ├── pagination-example.tsx                   # NEW
    ├── search-example.tsx                       # NEW
    ├── suspense-example.tsx                     # NEW
    ├── mutation-example.tsx                     # NEW
    └── schema-explorer.tsx                      # NEW

src/pages/
└── Index.tsx                                    # REWRITE — 6-card demo page

src/App.tsx                                      # MODIFY — wrap in provider, add /callback route, gate / with RequireAuth
```

Files removed: `src/test/example.test.ts` is a placeholder that the lovable repo ships with — leave it untouched.

---

## Task 0: Set up the worktree workspace

The worktree was created before this plan started (`~/.config/superpowers/worktrees/lovable-reference-implementation/matthews-auth-graphql`, branch `feature/matthews-auth-graphql`, `npm install` already run on baseline deps). All subsequent task paths are **relative to that worktree directory** unless explicitly stated otherwise.

- [ ] **Step 1: Confirm baseline tests pass**

Run: `npm test`
Expected: PASS — only `src/test/example.test.ts` runs and trivially passes (`expect(1 + 1).toBe(2)` equivalent). Confirms the existing Vitest setup works before we add anything.

If anything else fails, stop and investigate before proceeding.

---

## Task 1: Add `.gitignore`

The Lovable starter ships without a `.gitignore`. Add a standard Vite-style one before any commits.

**Files:**
- Create: `.gitignore`

- [ ] **Step 1: Write `.gitignore`**

```gitignore
# Dependencies
node_modules
.pnp
.pnp.*

# Build output
dist
dist-ssr
*.local

# Editor
.vscode/*
!.vscode/extensions.json
.idea
.DS_Store
*.suo
*.ntvs*
*.njsproj
*.sln
*.sw?

# Logs
logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
lerna-debug.log*
pnpm-debug.log*

# Env
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Test artefacts
coverage

# OS
Thumbs.db
```

- [ ] **Step 2: Verify `git status` is clean (untracked files only)**

Run: `git status`
Expected: `dist/` and `node_modules/` no longer show as untracked. `.gitignore` is the only new file.

- [ ] **Step 3: Commit**

```bash
git add .gitignore
```

```bash
git commit -m "chore: add .gitignore for Vite/React project"
```

---

## Task 2: Install dependencies

**Files:**
- Modify: `package.json`, `package-lock.json`

- [ ] **Step 1: Install runtime deps**

Run: `npm install react-oidc-context oidc-client-ts @apollo/client graphql rxjs`
Expected: Five packages added to `dependencies` in `package.json`. Apollo Client 4 expects `graphql` and `rxjs` as peer deps — that's why they're explicit. `oidc-client-ts` is a transitive of `react-oidc-context` but listing it explicitly lets us import `WebStorageStateStore` directly.

- [ ] **Step 2: Sanity check**

Run: `npm ls react-oidc-context oidc-client-ts @apollo/client graphql rxjs --depth=0`
Expected: All five resolve to a single version each (no `UNMET PEER DEPENDENCY` lines).

- [ ] **Step 3: Confirm baseline tests still pass**

Run: `npm test`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add package.json package-lock.json
```

```bash
git commit -m "chore: add react-oidc-context, apollo-client, graphql, rxjs"
```

---

## Task 3: `env.ts` — required env var helper

A copy of the nextjs version's `env.ts`, adapted for Vite (`import.meta.env` instead of `process.env`).

**Files:**
- Create: `src/lib/matthews-auth-graphql/env.ts`
- Test: `src/lib/matthews-auth-graphql/env.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/matthews-auth-graphql/env.test.ts`:

```ts
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { requiredEnv } from "./env";

describe("requiredEnv", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_TEST_VALUE", "hello");
    vi.stubEnv("VITE_TEST_EMPTY", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns the value when set", () => {
    expect(requiredEnv("VITE_TEST_VALUE")).toBe("hello");
  });

  it("throws an actionable error when missing", () => {
    expect(() => requiredEnv("VITE_DEFINITELY_UNSET")).toThrow(
      /\[matthews-auth-graphql\] Missing required env var VITE_DEFINITELY_UNSET/,
    );
  });

  it("throws when empty string (treated as missing)", () => {
    expect(() => requiredEnv("VITE_TEST_EMPTY")).toThrow(
      /VITE_TEST_EMPTY/,
    );
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/matthews-auth-graphql/env.test.ts`
Expected: FAIL — module `./env` does not exist.

- [ ] **Step 3: Write the implementation**

Create `src/lib/matthews-auth-graphql/env.ts`:

```ts
export function requiredEnv(name: string): string {
  const v = import.meta.env[name];
  if (!v) {
    throw new Error(
      `[matthews-auth-graphql] Missing required env var ${name}. See README → Local setup.`,
    );
  }
  return v;
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- src/lib/matthews-auth-graphql/env.test.ts`
Expected: PASS — 3 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/matthews-auth-graphql/env.ts src/lib/matthews-auth-graphql/env.test.ts
```

```bash
git commit -m "feat(matthews-auth-graphql): add requiredEnv helper"
```

---

## Task 4: Apollo client + link chain factory

The heart of the package. Three Apollo links: `authLink` (Bearer header from a ref) → `refreshLink` (on 401, run a refresh callback, update the ref, retry once) → `httpLink`.

To keep the link chain unit-testable without booting `react-oidc-context`, factor it into a pure factory `makeApolloClient(bridge)` that takes an `AuthBridge` interface. The React component `ApolloProviderWithAuth` builds the bridge from `useAuth()` and renders `<ApolloProvider>`.

**Files:**
- Create: `src/lib/matthews-auth-graphql/apollo-client.tsx`
- Test: `src/lib/matthews-auth-graphql/apollo-client.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/lib/matthews-auth-graphql/apollo-client.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { gql, ApolloLink, Observable } from "@apollo/client";
import { ServerError } from "@apollo/client/errors";
import { makeApolloClient } from "./apollo-client";

const PING = gql`
  query Ping {
    ping
  }
`;

function makeMockHttpLink(
  responses: Array<
    | { kind: "data"; data: unknown }
    | { kind: "401" }
  >,
) {
  let i = 0;
  const calls: Array<{ authorization: string | undefined }> = [];
  const link = new ApolloLink((operation) => {
    const headers = (operation.getContext().headers ?? {}) as Record<
      string,
      string
    >;
    calls.push({ authorization: headers.authorization });
    const r = responses[i++];
    if (!r) throw new Error("no more mock responses");
    return new Observable((observer) => {
      if (r.kind === "data") {
        observer.next({ data: r.data });
        observer.complete();
      } else {
        observer.error(
          new ServerError("Unauthorized", {
            response: new Response("", { status: 401 }),
            statusCode: 401,
            bodyText: "",
          }),
        );
      }
    });
  });
  return { link, calls };
}

describe("makeApolloClient", () => {
  it("attaches the current access token as Bearer", async () => {
    const { link: http, calls } = makeMockHttpLink([
      { kind: "data", data: { ping: "pong" } },
    ]);
    const client = makeApolloClient({
      bridge: {
        getAccessToken: () => "tok-A",
        refresh: vi.fn(),
      },
      httpLink: http,
    });

    const res = await client.query({ query: PING, fetchPolicy: "no-cache" });

    expect(res.data).toEqual({ ping: "pong" });
    expect(calls).toEqual([{ authorization: "Bearer tok-A" }]);
  });

  it("retries once with refreshed token after a 401", async () => {
    const { link: http, calls } = makeMockHttpLink([
      { kind: "401" },
      { kind: "data", data: { ping: "pong" } },
    ]);
    let token = "tok-A";
    const refresh = vi.fn(async () => {
      token = "tok-B";
      return token;
    });
    const client = makeApolloClient({
      bridge: {
        getAccessToken: () => token,
        refresh,
      },
      httpLink: http,
    });

    const res = await client.query({ query: PING, fetchPolicy: "no-cache" });

    expect(res.data).toEqual({ ping: "pong" });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([
      { authorization: "Bearer tok-A" },
      { authorization: "Bearer tok-B" },
    ]);
  });

  it("does not retry a second time after a second 401", async () => {
    const { link: http, calls } = makeMockHttpLink([
      { kind: "401" },
      { kind: "401" },
    ]);
    const refresh = vi.fn(async () => "tok-B");
    const client = makeApolloClient({
      bridge: {
        getAccessToken: () => "tok-A",
        refresh,
      },
      httpLink: http,
    });

    await expect(
      client.query({ query: PING, fetchPolicy: "no-cache" }),
    ).rejects.toThrow();

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(2);
  });

  it("does not attach a header when no token is available", async () => {
    const { link: http, calls } = makeMockHttpLink([
      { kind: "data", data: { ping: "pong" } },
    ]);
    const client = makeApolloClient({
      bridge: {
        getAccessToken: () => undefined,
        refresh: vi.fn(),
      },
      httpLink: http,
    });

    await client.query({ query: PING, fetchPolicy: "no-cache" });
    expect(calls[0].authorization).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/matthews-auth-graphql/apollo-client.test.tsx`
Expected: FAIL — module `./apollo-client` does not exist.

- [ ] **Step 3: Write the implementation**

Create `src/lib/matthews-auth-graphql/apollo-client.tsx`:

```tsx
/**
 * Apollo Client setup. Three links, in this order:
 *
 *   1. authLink     — reads the current Okta access token from the bridge
 *                     (kept in sync with useAuth) and sets the Authorization
 *                     header.
 *   2. refreshLink  — on 401, calls bridge.refresh() (which triggers
 *                     oidc-client-ts's silent renew via refresh_token rotation),
 *                     updates the bearer header, and retries the operation
 *                     ONCE. A second 401 bubbles up as a normal error.
 *   3. httpLink     — POST to VITE_GRAPHQL_API_URL.
 *
 * makeApolloClient is exported separately from ApolloProviderWithAuth so the
 * link chain can be unit-tested with a mock bridge + mock httpLink.
 */

import {
  ApolloClient,
  ApolloLink,
  ApolloProvider,
  HttpLink,
  InMemoryCache,
  ServerError,
} from "@apollo/client";
import { SetContextLink } from "@apollo/client/link/context";
import { ErrorLink } from "@apollo/client/link/error";
import { useAuth } from "react-oidc-context";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { from as rxFrom, switchMap } from "rxjs";
import { requiredEnv } from "./env";

export type AuthBridge = {
  getAccessToken: () => string | undefined;
  refresh: () => Promise<string | undefined>;
};

type MakeClientOptions = {
  bridge: AuthBridge;
  httpLink?: ApolloLink;
};

export function makeApolloClient({
  bridge,
  httpLink,
}: MakeClientOptions): ApolloClient {
  const authLink = new SetContextLink((prev) => {
    const prevHeaders = (prev.headers ?? {}) as Record<string, string>;
    const tok = bridge.getAccessToken();
    return {
      headers: {
        ...prevHeaders,
        ...(tok ? { authorization: `Bearer ${tok}` } : {}),
      },
    };
  });

  const refreshLink = new ErrorLink(({ error, operation, forward }) => {
    if (!ServerError.is(error) || error.statusCode !== 401) return;

    const ctx = operation.getContext() as { _refreshed?: boolean };
    if (ctx._refreshed) return; // already retried once — give up
    operation.setContext({ _refreshed: true });

    return rxFrom(bridge.refresh()).pipe(
      switchMap((newToken) => {
        operation.setContext((prev: { headers?: Record<string, string> }) => ({
          headers: {
            ...(prev.headers ?? {}),
            ...(newToken ? { authorization: `Bearer ${newToken}` } : {}),
          },
        }));
        return forward(operation);
      }),
    );
  });

  const terminating =
    httpLink ??
    new HttpLink({ uri: requiredEnv("VITE_GRAPHQL_API_URL") });

  return new ApolloClient({
    cache: new InMemoryCache(),
    link: ApolloLink.from([authLink, refreshLink, terminating]),
  });
}

/**
 * Bridges react-oidc-context's useAuth() into the Apollo link chain.
 *
 * The token ref pattern matches the nextjs sibling (apollo-client.tsx): a
 * ref gives the link chain a stable handle to a value the React tree keeps
 * fresh via useEffect. Writing to refs in render is disallowed by React
 * Compiler, so we update in an effect — children mount after this effect
 * runs, so the very first query already sees the populated token.
 */
export function ApolloProviderWithAuth({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const tokenRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    tokenRef.current = auth.user?.access_token;
  }, [auth.user?.access_token]);

  const client = useMemo(
    () =>
      makeApolloClient({
        bridge: {
          getAccessToken: () => tokenRef.current,
          refresh: async () => {
            // signinSilent throws if no refresh_token is available or if Okta
            // rejects the refresh. Surface that as undefined so authLink
            // simply omits the bearer header on retry, and the original 401
            // bubbles up as the operation's error.
            try {
              const user = await auth.signinSilent();
              const next = user?.access_token;
              tokenRef.current = next;
              return next;
            } catch {
              return undefined;
            }
          },
        },
      }),
    // auth.signinSilent is stable across renders (provided by AuthProvider);
    // the bridge only needs to be built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/lib/matthews-auth-graphql/apollo-client.test.tsx`
Expected: PASS — 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/matthews-auth-graphql/apollo-client.tsx src/lib/matthews-auth-graphql/apollo-client.test.tsx
```

```bash
git commit -m "feat(matthews-auth-graphql): add Apollo client with auth/refresh/http link chain"
```

---

## Task 5: Umbrella `<MatthewsAuthGraphqlProvider>`

Composes `react-oidc-context`'s `<AuthProvider>` with `<ApolloProviderWithAuth>`. Reads OIDC config from Vite env vars.

**Files:**
- Create: `src/lib/matthews-auth-graphql/provider.tsx`

This task has no unit test of its own — it's pure composition. The render-time behavior is covered by the require-auth tests (Task 6) and the demo page's manual verification (Task 17).

- [ ] **Step 1: Write the implementation**

Create `src/lib/matthews-auth-graphql/provider.tsx`:

```tsx
import { type ReactNode } from "react";
import { AuthProvider, type AuthProviderProps } from "react-oidc-context";
import { WebStorageStateStore } from "oidc-client-ts";
import { ApolloProviderWithAuth } from "./apollo-client";
import { requiredEnv } from "./env";

const OKTA_SCOPES = "openid profile email offline_access";

function buildOidcConfig(): AuthProviderProps {
  return {
    authority: requiredEnv("VITE_OKTA_ISSUER"),
    client_id: requiredEnv("VITE_OKTA_CLIENT_ID"),
    redirect_uri: requiredEnv("VITE_OKTA_REDIRECT_URI"),
    post_logout_redirect_uri: window.location.origin,
    scope: OKTA_SCOPES,
    // Use the refresh_token grant for silent renew (we requested
    // offline_access). Without this flag oidc-client-ts falls back to an
    // iframe-based silent renew which third-party-cookie restrictions break
    // in modern browsers.
    automaticSilentRenew: true,
    // Persist the session across page reloads. Default is in-memory only,
    // which means a hard refresh kicks the user back to /login.
    userStore: new WebStorageStateStore({ store: window.localStorage }),
    onSigninCallback: () => {
      // Strip the `code` and `state` query params from the URL after the
      // callback completes — keeps the address bar clean and prevents the
      // params from re-running the exchange on a reload.
      window.history.replaceState(
        {},
        document.title,
        window.location.pathname,
      );
    },
  };
}

export function MatthewsAuthGraphqlProvider({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <AuthProvider {...buildOidcConfig()}>
      <ApolloProviderWithAuth>{children}</ApolloProviderWithAuth>
    </AuthProvider>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/matthews-auth-graphql/provider.tsx
```

```bash
git commit -m "feat(matthews-auth-graphql): add umbrella MatthewsAuthGraphqlProvider"
```

---

## Task 6: `<RequireAuth>` route guard

Replaces the nextjs `requireSession()` + edge middleware pair. Wraps a route element; auto-triggers `signinRedirect()` when the user is unauthenticated, sending them straight to Okta's hosted sign-in page (no intermediate `/login` UI we own). Renders nothing while OIDC resolves the session.

**Files:**
- Create: `src/lib/matthews-auth-graphql/require-auth.tsx`
- Test: `src/lib/matthews-auth-graphql/require-auth.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `src/lib/matthews-auth-graphql/require-auth.test.tsx`:

```tsx
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./require-auth";

vi.mock("react-oidc-context", () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from "react-oidc-context";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<RequireAuth />}>
          <Route path="/protected" element={<div>protected content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("RequireAuth", () => {
  it("renders the outlet when authenticated", () => {
    const signinRedirect = vi.fn();
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      activeNavigator: undefined,
      signinRedirect,
    } as unknown as ReturnType<typeof useAuth>);

    renderAt("/protected");
    expect(screen.getByText("protected content")).toBeInTheDocument();
    expect(signinRedirect).not.toHaveBeenCalled();
  });

  it("calls signinRedirect when unauthenticated and renders nothing", () => {
    const signinRedirect = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      activeNavigator: undefined,
      signinRedirect,
    } as unknown as ReturnType<typeof useAuth>);

    renderAt("/protected");
    expect(signinRedirect).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("protected content")).not.toBeInTheDocument();
  });

  it("renders nothing while session is loading and does not redirect", () => {
    const signinRedirect = vi.fn();
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      isLoading: true,
      activeNavigator: undefined,
      signinRedirect,
    } as unknown as ReturnType<typeof useAuth>);

    renderAt("/protected");
    expect(screen.queryByText("protected content")).not.toBeInTheDocument();
    expect(signinRedirect).not.toHaveBeenCalled();
  });

  it("does not call signinRedirect again while a redirect is already in flight", () => {
    const signinRedirect = vi.fn();
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      activeNavigator: "signinRedirect",
      signinRedirect,
    } as unknown as ReturnType<typeof useAuth>);

    renderAt("/protected");
    expect(signinRedirect).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- src/lib/matthews-auth-graphql/require-auth.test.tsx`
Expected: FAIL — module `./require-auth` does not exist.

- [ ] **Step 3: Write the implementation**

Create `src/lib/matthews-auth-graphql/require-auth.tsx`:

```tsx
import { useEffect } from "react";
import { Outlet } from "react-router-dom";
import { useAuth } from "react-oidc-context";

/**
 * Route element that renders its children only when an authenticated session
 * is present. When unauthenticated, kicks off `signinRedirect()` directly so
 * the user lands on Okta's hosted sign-in page — no intermediate `/login`
 * UI we own.
 *
 * `activeNavigator` is `"signinRedirect"` while the redirect is in flight;
 * gating on it prevents StrictMode double-invokes (and any re-render before
 * the actual location.assign fires) from queuing duplicate redirects.
 *
 * Usage:
 *   <Route element={<RequireAuth />}>
 *     <Route path="/" element={<Index />} />
 *   </Route>
 */
export function RequireAuth() {
  const auth = useAuth();

  useEffect(() => {
    if (
      !auth.isLoading &&
      !auth.isAuthenticated &&
      !auth.activeNavigator
    ) {
      void auth.signinRedirect();
    }
  }, [
    auth.isLoading,
    auth.isAuthenticated,
    auth.activeNavigator,
    auth.signinRedirect,
  ]);

  if (!auth.isAuthenticated) return null;
  return <Outlet />;
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- src/lib/matthews-auth-graphql/require-auth.test.tsx`
Expected: PASS — 4 tests.

- [ ] **Step 5: Commit**

```bash
git add src/lib/matthews-auth-graphql/require-auth.tsx src/lib/matthews-auth-graphql/require-auth.test.tsx
```

```bash
git commit -m "feat(matthews-auth-graphql): add RequireAuth route guard"
```

---

## Task 7: `<LoginCallback>` route component

Mounted at `redirect_uri` (e.g. `/callback`). `react-oidc-context`'s `<AuthProvider>` automatically processes the `code` + `state` params on the URL when its config matches; this component just shows a "Signing in..." state and redirects to `/` once `isAuthenticated` flips true.

**Files:**
- Create: `src/lib/matthews-auth-graphql/login-callback.tsx`

No unit test — pure delegation to the AuthProvider. Manual verification covers it.

- [ ] **Step 1: Write the implementation**

Create `src/lib/matthews-auth-graphql/login-callback.tsx`:

```tsx
import { Navigate } from "react-router-dom";
import { useAuth } from "react-oidc-context";

/**
 * Handles the OIDC redirect callback. Mounted at redirect_uri (typically
 * /callback). The <AuthProvider> auto-detects `code` and `state` query
 * params on this URL and runs the token exchange; we just render a simple
 * status while it does, then bounce home.
 *
 * On error, render the message and a link back to /login. We intentionally
 * don't auto-redirect on error — letting the user see what went wrong is
 * more debuggable than a redirect loop with no breadcrumb.
 */
export function LoginCallback() {
  const auth = useAuth();

  if (auth.error) {
    return (
      <div className="mx-auto max-w-md p-6 space-y-3">
        <h1 className="text-xl font-semibold">Sign-in failed</h1>
        <pre className="text-sm text-destructive whitespace-pre-wrap">
          {auth.error.message}
        </pre>
        <a href="/login" className="text-sm underline">
          Try again
        </a>
      </div>
    );
  }

  if (auth.isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="mx-auto max-w-md p-6">
      <p className="text-sm text-muted-foreground">Signing in…</p>
    </div>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/matthews-auth-graphql/login-callback.tsx
```

```bash
git commit -m "feat(matthews-auth-graphql): add LoginCallback route component"
```

---

## Task 8: Public `index.ts` exports

The single public surface of the package.

**Files:**
- Create: `src/lib/matthews-auth-graphql/index.ts`

- [ ] **Step 1: Write the implementation**

Create `src/lib/matthews-auth-graphql/index.ts`:

```ts
export { MatthewsAuthGraphqlProvider } from "./provider";
export { RequireAuth } from "./require-auth";
export { LoginCallback } from "./login-callback";

// Re-export so app builders import session metadata (user.profile, etc.)
// from the package, not directly from react-oidc-context — keeps the
// dependency on the OIDC library swappable from a single place.
export { useAuth } from "react-oidc-context";
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/lib/matthews-auth-graphql/index.ts
```

```bash
git commit -m "feat(matthews-auth-graphql): expose public index.ts"
```

---

## Task 9: GraphQL example queries

Direct copy of the nextjs `examples.ts`, minus the `NOTIFICATIONS_COUNT_QUERY` (was Card 1, dropped).

**Files:**
- Create: `src/graphql/examples.ts`

- [ ] **Step 1: Write the file**

Create `src/graphql/examples.ts`:

```ts
import { gql } from "@apollo/client";
import { getIntrospectionQuery } from "graphql";

// --- Cards 1 and 3: cursor pagination + orderBy ---
// Reused: card 1 fetches via useQuery with fetchMore; card 3 uses
// useSuspenseQuery for declarative loading via Suspense.
export const RECENT_NOTIFICATIONS_QUERY = gql`
  query RecentNotifications($first: Int!, $after: Cursor, $read: Boolean!) {
    notifications(
      first: $first
      after: $after
      where: { read: $read }
      orderBy: { direction: DESC, field: CREATED_AT }
    ) {
      edges {
        node {
          id
          createdAt
          read
        }
      }
      pageInfo {
        endCursor
        hasNextPage
      }
    }
  }
`;

// --- Card 2: full-text search via Meilisearch-backed `search` field ---
export const SEARCH_PROPOSALS_QUERY = gql`
  query SearchProposals($query: String!) {
    proposals(where: { search: $query }, first: 10) {
      edges {
        node {
          id
          name
          client {
            id
            fullName
          }
        }
      }
    }
  }
`;

// --- Card 4: read current value + no-op mutation ---
// Uses `calendarURL` (nullable String) so the demo works even when the field
// is unset — we just write the current value (possibly null) back unchanged.
export const CALENDAR_URL_QUERY = gql`
  query CalendarUrl {
    UserSettings {
      calendarURL
    }
  }
`;

export const UPDATE_CALENDAR_URL_NOOP_MUTATION = gql`
  mutation UpdateCalendarUrlNoOp($calendarURL: String) {
    UpdateUserSettings(input: { calendarURL: $calendarURL }) {
      calendarURL
    }
  }
`;

// --- Card 6: introspection query rendered as SDL via printSchema ---
export const INTROSPECTION_QUERY = gql(getIntrospectionQuery());
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/graphql/examples.ts
```

```bash
git commit -m "feat: add GraphQL example queries for demo page"
```

---

## Task 10: Tiny `<CodeBlock>` primitive

Stripped-down version of the nextjs `CodeBlock` — same labelled `<pre>` shape, but no copy button (matches the user's "as close to lovable base as possible" preference). Uses only existing primitives (`cn` from `@/lib/utils`).

**Files:**
- Create: `src/components/code-block.tsx`

- [ ] **Step 1: Write the implementation**

Create `src/components/code-block.tsx`:

```tsx
import { cn } from "@/lib/utils";

export function CodeBlock({
  children,
  label,
  className,
}: {
  children: string;
  label?: string;
  className?: string;
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
      )}
      <pre
        className={cn(
          "overflow-x-auto rounded-md bg-muted p-3 text-xs leading-relaxed",
          className,
        )}
      >
        <code>{children}</code>
      </pre>
    </div>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/code-block.tsx
```

```bash
git commit -m "feat: add CodeBlock primitive for demo page"
```

---

## Task 11: `<SignOutButton>`

**Local-only sign-out by design** — the user remains signed in to Okta and other Okta-backed apps. After `removeUser()` clears this app's stored OIDC session, we hard-redirect to `/`, where `<RequireAuth>` will see no session and trigger a fresh `signinRedirect()`. Caveat called out in the README: if the user's Okta SSO session is still alive (the common case in corporate SSO), Okta silently re-issues a code and the user is signed back in immediately — making the button look like a no-op. This is the documented tradeoff of local-only logout without an intermediate `/logged-out` landing page.

**Files:**
- Create: `src/components/sign-out-button.tsx`

- [ ] **Step 1: Write the implementation**

Create `src/components/sign-out-button.tsx`:

```tsx
import { useAuth } from "@/lib/matthews-auth-graphql";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const auth = useAuth();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        // Local sign-out: clears this app's stored OIDC session, then
        // hard-navigates to "/" so RequireAuth re-runs from a clean slate.
        // Hard navigate (not react-router Navigate) — we want the React tree
        // to remount so any cached Apollo data tied to the prior token is
        // dropped along with the session.
        void auth.removeUser().then(() => {
          window.location.href = "/";
        });
      }}
    >
      Sign out
    </Button>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/sign-out-button.tsx
```

```bash
git commit -m "feat: add SignOutButton component"
```

---

## Task 12: Pagination example (Card 1)

Direct port of nextjs Card 2 (`useQuery` + `fetchMore`).

**Files:**
- Create: `src/components/examples/pagination-example.tsx`

- [ ] **Step 1: Write the implementation**

Create `src/components/examples/pagination-example.tsx`:

```tsx
import { useQuery } from "@apollo/client/react";
import { print } from "graphql";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/code-block";
import { RECENT_NOTIFICATIONS_QUERY } from "@/graphql/examples";

const PAGE_SIZE = 5;

type NotificationsData = {
  notifications: {
    edges: Array<{
      node: { id: string; createdAt: string; read: boolean };
    }>;
    pageInfo: { endCursor: string | null; hasNextPage: boolean };
  };
};

export function PaginationExample() {
  const { data, loading, error, fetchMore } = useQuery<NotificationsData>(
    RECENT_NOTIFICATIONS_QUERY,
    { variables: { first: PAGE_SIZE, read: false, after: null } },
  );

  const edges = data?.notifications?.edges ?? [];
  const pageInfo = data?.notifications?.pageInfo;

  return (
    <div className="space-y-3">
      <CodeBlock label="Query">{print(RECENT_NOTIFICATIONS_QUERY)}</CodeBlock>

      {error && <pre className="text-sm text-destructive">{error.message}</pre>}

      {data && (
        <CodeBlock label="Response">{JSON.stringify(data, null, 2)}</CodeBlock>
      )}

      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Rendered
      </p>

      {loading && edges.length === 0 ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : edges.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No unread notifications.
        </p>
      ) : (
        <ul className="space-y-1 text-sm">
          {edges.map((edge) => (
            <li key={edge.node.id} className="font-mono text-xs">
              {edge.node.createdAt} — {edge.node.id}
            </li>
          ))}
        </ul>
      )}

      {pageInfo?.hasNextPage && (
        <Button
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={() =>
            fetchMore({
              variables: { after: pageInfo.endCursor },
              updateQuery: (prev, { fetchMoreResult }) => {
                if (!fetchMoreResult) return prev;
                return {
                  ...fetchMoreResult,
                  notifications: {
                    ...fetchMoreResult.notifications,
                    edges: [
                      ...prev.notifications.edges,
                      ...fetchMoreResult.notifications.edges,
                    ],
                  },
                };
              },
            })
          }
        >
          Load more
        </Button>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/examples/pagination-example.tsx
```

```bash
git commit -m "feat: add pagination example (Card 1)"
```

---

## Task 13: Search example (Card 2)

Direct port. Uses native `<input>` rather than shadcn's `Input` to match the nextjs sibling exactly — but `Input` is also available if a future agent prefers consistency.

**Files:**
- Create: `src/components/examples/search-example.tsx`

- [ ] **Step 1: Write the implementation**

Create `src/components/examples/search-example.tsx`:

```tsx
import { useState } from "react";
import { useQuery } from "@apollo/client/react";
import { print } from "graphql";
import { CodeBlock } from "@/components/code-block";
import { Input } from "@/components/ui/input";
import { SEARCH_PROPOSALS_QUERY } from "@/graphql/examples";

type ProposalsData = {
  proposals: {
    edges: Array<{
      node: {
        id: string;
        name: string;
        client: { id: string; fullName: string } | null;
      };
    }>;
  };
};

export function SearchExample() {
  const [query, setQuery] = useState("");
  const skip = query.trim().length < 2;

  const { data, loading, error } = useQuery<ProposalsData>(
    SEARCH_PROPOSALS_QUERY,
    { variables: { query }, skip },
  );

  const edges = data?.proposals?.edges ?? [];

  return (
    <div className="space-y-3">
      <CodeBlock label="Query">{print(SEARCH_PROPOSALS_QUERY)}</CodeBlock>

      <Input
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search proposals (min 2 chars)…"
      />

      {error && <pre className="text-sm text-destructive">{error.message}</pre>}

      {!skip && data && (
        <CodeBlock label="Response">{JSON.stringify(data, null, 2)}</CodeBlock>
      )}

      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Rendered
      </p>

      {skip ? (
        <p className="text-sm text-muted-foreground">
          Type at least 2 characters to search.
        </p>
      ) : loading ? (
        <p className="text-sm text-muted-foreground">Searching…</p>
      ) : edges.length === 0 ? (
        <p className="text-sm text-muted-foreground">No matches.</p>
      ) : (
        <ul className="space-y-1 text-sm">
          {edges.map((edge) => (
            <li key={edge.node.id}>
              <span className="font-medium">{edge.node.name}</span>
              {edge.node.client && (
                <span className="text-muted-foreground">
                  {" "}
                  — {edge.node.client.fullName}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/examples/search-example.tsx
```

```bash
git commit -m "feat: add search example (Card 2)"
```

---

## Task 14: Suspense example (Card 3)

`useSuspenseQuery` for declarative loading via `<Suspense>` boundary. Reframed from the nextjs version's `<SafePreload>` (preload concept doesn't exist client-side).

**Files:**
- Create: `src/components/examples/suspense-example.tsx`

- [ ] **Step 1: Write the implementation**

Create `src/components/examples/suspense-example.tsx`:

```tsx
import { Suspense } from "react";
import { useSuspenseQuery } from "@apollo/client/react";
import { print } from "graphql";
import { CodeBlock } from "@/components/code-block";
import { RECENT_NOTIFICATIONS_QUERY } from "@/graphql/examples";

const VARS = { first: 3, after: null, read: false };

type NotificationsData = {
  notifications: {
    edges: Array<{ node: { id: string; createdAt: string } }>;
  };
};

function NotificationsView() {
  const { data } = useSuspenseQuery<NotificationsData>(
    RECENT_NOTIFICATIONS_QUERY,
    { variables: VARS },
  );
  const edges = data?.notifications?.edges ?? [];
  return (
    <div className="space-y-3">
      <CodeBlock label="Response">{JSON.stringify(data, null, 2)}</CodeBlock>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Rendered
      </p>
      {edges.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No unread notifications.
        </p>
      ) : (
        <ul className="space-y-1 text-sm">
          {edges.map((edge) => (
            <li key={edge.node.id} className="font-mono text-xs">
              {edge.node.createdAt} — {edge.node.id}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SuspenseExample() {
  return (
    <div className="space-y-3">
      <CodeBlock label="Query">{print(RECENT_NOTIFICATIONS_QUERY)}</CodeBlock>
      <Suspense
        fallback={
          <p className="text-sm text-muted-foreground">Loading…</p>
        }
      >
        <NotificationsView />
      </Suspense>
    </div>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/examples/suspense-example.tsx
```

```bash
git commit -m "feat: add useSuspenseQuery example (Card 3)"
```

---

## Task 15: Mutation example (Card 4)

Direct port. Drops the `useMounted` gate — the nextjs version needs it because base-ui's `<Button disabled>` serializes differently SSR vs CSR; we have no SSR plane, so the gate is dead weight.

**Files:**
- Create: `src/components/examples/mutation-example.tsx`

- [ ] **Step 1: Write the implementation**

Create `src/components/examples/mutation-example.tsx`:

```tsx
import { useMutation, useQuery } from "@apollo/client/react";
import { print } from "graphql";
import { Button } from "@/components/ui/button";
import { CodeBlock } from "@/components/code-block";
import {
  CALENDAR_URL_QUERY,
  UPDATE_CALENDAR_URL_NOOP_MUTATION,
} from "@/graphql/examples";

type SettingsData = {
  UserSettings: { calendarURL: string | null } | null;
};

type MutationResult = {
  UpdateUserSettings: { calendarURL: string | null };
};

export function MutationExample() {
  const {
    data,
    loading: queryLoading,
    error: queryError,
  } = useQuery<SettingsData>(CALENDAR_URL_QUERY);

  const [
    runMutation,
    { loading: mutating, error: mutationError, data: mutationData },
  ] = useMutation<MutationResult>(UPDATE_CALENDAR_URL_NOOP_MUTATION);

  const current = data?.UserSettings?.calendarURL ?? null;

  return (
    <div className="space-y-3">
      <CodeBlock label="Mutation">
        {print(UPDATE_CALENDAR_URL_NOOP_MUTATION)}
      </CodeBlock>

      {queryError && (
        <pre className="text-sm text-destructive">{queryError.message}</pre>
      )}

      <CodeBlock label="Response">
        {mutationData
          ? JSON.stringify(mutationData, null, 2)
          : "// Click \"Re-save (no-op)\" to run the mutation."}
      </CodeBlock>

      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        Rendered
      </p>

      <p className="text-sm">
        Current <code>calendarURL</code>:{" "}
        <span className="font-mono">
          {queryLoading ? "loading…" : JSON.stringify(current)}
        </span>
      </p>

      <Button
        size="sm"
        variant="outline"
        disabled={mutating || queryLoading}
        onClick={() => runMutation({ variables: { calendarURL: current } })}
      >
        {mutating ? "Saving…" : "Re-save (no-op)"}
      </Button>

      {mutationError && (
        <pre className="text-sm text-destructive">{mutationError.message}</pre>
      )}

      {mutationData && (
        <p className="text-sm text-muted-foreground">
          Server returned:{" "}
          <span className="font-mono">
            {JSON.stringify(mutationData.UpdateUserSettings?.calendarURL)}
          </span>
        </p>
      )}
    </div>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/examples/mutation-example.tsx
```

```bash
git commit -m "feat: add useMutation example (Card 4)"
```

---

## Task 16: Schema explorer (Card 6)

Direct port. Same `fetchPolicy: "no-cache"` rationale.

**Files:**
- Create: `src/components/examples/schema-explorer.tsx`

- [ ] **Step 1: Write the implementation**

Create `src/components/examples/schema-explorer.tsx`:

```tsx
import { useMemo } from "react";
import { useQuery } from "@apollo/client/react";
import {
  buildClientSchema,
  printSchema,
  type IntrospectionQuery,
} from "graphql";
import { CodeBlock } from "@/components/code-block";
import { INTROSPECTION_QUERY } from "@/graphql/examples";

export function SchemaExplorer() {
  const { data, loading, error } = useQuery<IntrospectionQuery>(
    INTROSPECTION_QUERY,
    // Introspection responses are large and rarely change during a session.
    // Skip the normalised cache so we neither balloon it nor pay the cost
    // of normalising every schema type. Do not copy this policy to regular
    // queries — it's specific to introspection's size/volatility profile.
    { fetchPolicy: "no-cache" },
  );

  const sdl = useMemo(() => {
    if (!data) return null;
    try {
      return printSchema(buildClientSchema(data));
    } catch (err) {
      return err instanceof Error ? err.message : String(err);
    }
  }, [data]);

  if (loading) {
    return (
      <p className="text-sm text-muted-foreground">Loading introspection…</p>
    );
  }
  if (error) {
    return <pre className="text-sm text-destructive">{error.message}</pre>;
  }
  if (!sdl) {
    return <p className="text-sm text-muted-foreground">No schema returned.</p>;
  }

  return (
    <CodeBlock label="Schema (SDL)" className="max-h-[600px] overflow-auto">
      {sdl}
    </CodeBlock>
  );
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/examples/schema-explorer.tsx
```

```bash
git commit -m "feat: add schema explorer example (Card 6)"
```

---

## Task 17: Demo page — replace `Index.tsx`

Replaces the placeholder Lovable home with the 6-card layout.

**Files:**
- Modify: `src/pages/Index.tsx`

- [ ] **Step 1: Replace the contents**

Overwrite `src/pages/Index.tsx`:

```tsx
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CodeBlock } from "@/components/code-block";
import { SignOutButton } from "@/components/sign-out-button";
import { useAuth } from "@/lib/matthews-auth-graphql";
import { PaginationExample } from "@/components/examples/pagination-example";
import { SearchExample } from "@/components/examples/search-example";
import { SuspenseExample } from "@/components/examples/suspense-example";
import { MutationExample } from "@/components/examples/mutation-example";
import { SchemaExplorer } from "@/components/examples/schema-explorer";

const REFRESH_LINK_SNIPPET = `const refreshLink = new ErrorLink(({ error, operation, forward }) => {
  if (!ServerError.is(error) || error.statusCode !== 401) return;

  const ctx = operation.getContext() as { _refreshed?: boolean };
  if (ctx._refreshed) return; // already retried once — give up
  operation.setContext({ _refreshed: true });

  return rxFrom(bridge.refresh()).pipe(
    switchMap((newToken) => {
      operation.setContext((prev) => ({
        headers: {
          ...(prev.headers ?? {}),
          ...(newToken ? { authorization: \`Bearer \${newToken}\` } : {}),
        },
      }));
      return forward(operation);
    }),
  );
});`;

const Index = () => {
  const auth = useAuth();
  const greeting =
    auth.user?.profile.name ?? auth.user?.profile.email ?? "there";

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Hello, {greeting}</h1>
        <SignOutButton />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>About these examples</CardTitle>
          <CardDescription>
            Each card below is a working reference for a common GraphQL
            pattern on this stack (Apollo Client 4 + React + Vite + Okta-backed
            bearer auth). For every card you get the <strong>query</strong>{" "}
            (or mutation) exactly as it&rsquo;s sent to the API, the{" "}
            <strong>response</strong> returned by the server, and a small{" "}
            <strong>rendered</strong> UI that consumes the data. Source for
            each example lives under <code>src/graphql/examples.ts</code> and{" "}
            <code>src/components/examples/</code>.
            <br />
            <br />
            The API&rsquo;s public docs don&rsquo;t expose a schema reference,
            and the GraphQL endpoint is behind Okta — so the{" "}
            <strong>schema introspection</strong> card (6) is the easiest way
            to browse every type and field available. It runs the standard
            introspection query through the same authenticated client the rest
            of the app uses and prints the result as SDL.
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Card 1 — useQuery + cursor pagination */}
      <Card>
        <CardHeader>
          <CardTitle>1. Client query with cursor pagination</CardTitle>
          <CardDescription>
            <code>useQuery</code> + <code>fetchMore</code>. Demonstrates the
            relay-style <code>edges &#123; node &#125;</code>,{" "}
            <code>pageInfo</code> cursors, and <code>orderBy</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <PaginationExample />
        </CardContent>
      </Card>

      {/* Card 2 — full-text search */}
      <Card>
        <CardHeader>
          <CardTitle>2. Full-text search</CardTitle>
          <CardDescription>
            <code>where: {"{ search: $query }"}</code> — the
            Meilisearch-backed search field that spans multiple indexed
            columns on the proposal.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SearchExample />
        </CardContent>
      </Card>

      {/* Card 3 — useSuspenseQuery */}
      <Card>
        <CardHeader>
          <CardTitle>3. useSuspenseQuery</CardTitle>
          <CardDescription>
            Declarative loading via React&rsquo;s <code>&lt;Suspense&gt;</code>{" "}
            boundary. The component that calls{" "}
            <code>useSuspenseQuery</code> doesn&rsquo;t render until data is
            ready — the parent&rsquo;s <code>fallback</code> renders in the
            meantime.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SuspenseExample />
        </CardContent>
      </Card>

      {/* Card 4 — useMutation (no-op) */}
      <Card>
        <CardHeader>
          <CardTitle>4. useMutation (no-op)</CardTitle>
          <CardDescription>
            Reads the current <code>calendarURL</code> and writes the same
            value back. The mutation runs against the real server but changes
            nothing.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MutationExample />
        </CardContent>
      </Card>

      {/* Card 5 — 401 refresh explainer (static) */}
      <Card>
        <CardHeader>
          <CardTitle>5. 401 access-token refresh</CardTitle>
          <CardDescription>
            Handled automatically by the Apollo link chain — no UI wiring
            needed. A 401 triggers <code>signinSilent()</code>, which rotates
            the Okta <code>access_token</code>, and the request is retried
            once with the new token. See{" "}
            <code>src/lib/matthews-auth-graphql/apollo-client.tsx</code>.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CodeBlock>{REFRESH_LINK_SNIPPET}</CodeBlock>
        </CardContent>
      </Card>

      {/* Card 6 — Introspection rendered as SDL */}
      <Card>
        <CardHeader>
          <CardTitle>6. Schema introspection</CardTitle>
          <CardDescription>
            Runs the standard introspection query against the API, rebuilds a{" "}
            <code>GraphQLSchema</code> via <code>buildClientSchema</code>, and
            prints it as SDL with <code>printSchema</code>. Both helpers come
            from the <code>graphql</code> package.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SchemaExplorer />
        </CardContent>
      </Card>
    </main>
  );
};

export default Index;
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Commit**

```bash
git add src/pages/Index.tsx
```

```bash
git commit -m "feat: replace placeholder Index with 6-card demo page"
```

---

## Task 18: Wire it all up in `App.tsx`

Wrap the app in `<MatthewsAuthGraphqlProvider>`, register `/callback` as a public route, and put `Index` behind `<RequireAuth>`. No `/login` or `/logged-out` routes — `<RequireAuth>` redirects directly to Okta's hosted sign-in, and `<SignOutButton>` reloads `/` (which then re-redirects to Okta if no session). Keep the existing `QueryClientProvider`, `TooltipProvider`, and toaster setup — they stay alongside the new auth/Apollo provider.

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: Replace the contents**

Overwrite `src/App.tsx`:

```tsx
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  MatthewsAuthGraphqlProvider,
  RequireAuth,
  LoginCallback,
} from "@/lib/matthews-auth-graphql";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <MatthewsAuthGraphqlProvider>
          <Routes>
            {/* Public OIDC redirect callback */}
            <Route path="/callback" element={<LoginCallback />} />

            {/* Protected routes */}
            <Route element={<RequireAuth />}>
              <Route path="/" element={<Index />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </MatthewsAuthGraphqlProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Run the full test suite**

Run: `npm test`
Expected: PASS — all tests (env, apollo-client, require-auth, plus the original `example.test.ts`) green.

- [ ] **Step 4: Commit**

```bash
git add src/App.tsx
```

```bash
git commit -m "feat: wrap app in MatthewsAuthGraphqlProvider and register auth routes"
```

---

## Task 19: `.env.example`

Document the required env vars.

**Files:**
- Create: `.env.example`

- [ ] **Step 1: Write the file**

Create `.env.example`:

```
# Okta OIDC application (public client; no client secret).
# AUTH_OKTA_ISSUER is the bare org URL — no /oauth2/default suffix.
VITE_OKTA_ISSUER=https://your-org.okta.com
VITE_OKTA_CLIENT_ID=
# Where Okta sends the user after consent. Must match the Okta app's
# Sign-in redirect URI exactly.
VITE_OKTA_REDIRECT_URI=http://localhost:8080/callback

# GraphQL API endpoint (browser-reachable — Vite exposes anything prefixed
# with VITE_ to the client bundle).
VITE_GRAPHQL_API_URL=
```

- [ ] **Step 2: Commit**

```bash
git add .env.example
```

```bash
git commit -m "docs: add .env.example with required Okta + GraphQL vars"
```

---

## Task 20: Pin Vite dev server to port 8080

The `.env.example` references `http://localhost:8080/callback` for `VITE_OKTA_REDIRECT_URI` — this is what gets registered in the Okta app's Sign-in redirect URIs. Vite's default port is 5173 and falls back to a free one if taken. Pin it to 8080 so the redirect URI is stable.

**Files:**
- Modify: `vite.config.ts`

- [ ] **Step 1: Inspect the current config**

Run: `cat vite.config.ts`
Expected: Existing Vite config with React SWC plugin and `@/` alias.

- [ ] **Step 2: Add the `server.port` setting**

Edit `vite.config.ts` — add a `server: { host: "::", port: 8080 }` section to the `defineConfig` object (alongside the existing `plugins` and `resolve` entries). The exact merge depends on the file's current shape; if it already has a `server` block, add `port: 8080` to it.

- [ ] **Step 3: Verify it compiles and the dev server starts on the expected port**

Run: `npm run dev` (then ctrl-C once it logs `Local:   http://localhost:8080/`)
Expected: Output shows port 8080.

- [ ] **Step 4: Commit**

```bash
git add vite.config.ts
```

```bash
git commit -m "chore: pin Vite dev server to port 8080 to match Okta redirect URI"
```

---

## Task 21: Agent-facing rules — `CLAUDE.md` and `AGENTS.md`

Mirror the nextjs sibling's CLAUDE.md → @AGENTS.md indirection so agents land on the same anti-pattern list and architecture-at-a-glance rules.

**Files:**
- Create: `CLAUDE.md`
- Create: `AGENTS.md`

- [ ] **Step 1: Write `CLAUDE.md`**

Create `CLAUDE.md`:

```markdown
@AGENTS.md
```

- [ ] **Step 2: Write `AGENTS.md`**

Create `AGENTS.md`:

```markdown
# This is a vanilla React + Vite SPA, not Next.js

If your training data points you toward server components, server actions,
edge middleware, or any next-auth API — those don't apply here. There is
exactly one runtime: the browser.

# Building new routes and components

Everything auth- and GraphQL-related lives in `src/lib/matthews-auth-graphql/`. The package exposes one import path:

- `@/lib/matthews-auth-graphql` — `MatthewsAuthGraphqlProvider`, `RequireAuth`, `LoginCallback`, `useAuth` (re-exported from `react-oidc-context`).

When adding a page or component under `src/pages/**` or `src/components/**`, trust the wrapper:

- Do **not** create new `ApolloClient` instances.
- Do **not** wrap any tree in another `<AuthProvider>` — the umbrella in `src/App.tsx` already does it.
- Do **not** implement token-refresh, 401 retry, or session polling — they're already handled inside the package.
- Use `useQuery` / `useMutation` / `useSuspenseQuery` from `@apollo/client/react`. The provider above you has wired them up.
- Use `useAuth` from `@/lib/matthews-auth-graphql` for session metadata (the user's `profile.name`, `profile.email`, `error`); never to pull the access token for a hand-rolled `fetch`.

## Protecting routes

Wrap a route element in `<RequireAuth>`:

```tsx
<Route element={<RequireAuth />}>
  <Route path="/" element={<Index />} />
</Route>
```

`RequireAuth` calls `signinRedirect()` for unauthenticated users (sending them straight to Okta's hosted sign-in) and renders nothing while the OIDC session is hydrating.

If something you need isn't covered by the package, surface the gap (ask the user, or extend the package deliberately). Don't bypass the wrapper with ad-hoc code.

# Don't do this — silent anti-patterns

The four patterns below are what an agent reaches for by reflex when they skip the helpers above. Three of the four fail **silently** — tests pass, TypeScript is quiet, runtime looks fine — until a refresh edge case manifests in production. Treat each as a bug.

1. **`new ApolloClient(...)` in a component.** Bypasses the `authLink → refreshLink → httpLink` chain entirely. Token refresh silently no-ops; the component sees 401s it can't explain. Use `useQuery` / `useMutation` / `useSuspenseQuery` from `@apollo/client/react`.

2. **A second `<AuthProvider>` wrapping a subtree.** `react-oidc-context` won't crash, but the inner provider opens a separate session lifecycle and the two will fight over storage keys. The umbrella in `App.tsx` already installs one.

3. **Hand-rolled refresh on top of `useAuth()`.** Conflicts with `refreshLink`'s single-retry guarantee and with `oidc-client-ts`'s built-in serialization of silent renews. If you think you need this, the answer is no — file a bug against the package instead.

4. **Raw `fetch(GRAPHQL_URL, { headers: { Authorization: \`Bearer ${user.access_token}\` }})`.** Works once, then breaks when the access token expires — no `refreshLink`, no retry. Agents reach for this when writing a non-Apollo HTTP call to the GraphQL API; don't. For a truly non-GraphQL authenticated HTTP call to some *other* service, stop and ask — no `fetchWithAuth` helper exists yet and the correct abstraction depends on which service.

If you're about to write any of the four, the root cause is almost always "I didn't know `matthews-auth-graphql` handles that." Re-read the sections above.
```

- [ ] **Step 3: Commit**

```bash
git add CLAUDE.md AGENTS.md
```

```bash
git commit -m "docs: add agent-facing CLAUDE.md and AGENTS.md"
```

---

## Task 22: Rewrite `README.md`

The current README is one line. Replace it with a SPA-flavored equivalent of the nextjs README — same shape (architecture-at-a-glance, public surface table, env vars, refresh flow, security notes), shorter (one runtime).

**Files:**
- Modify: `README.md`

- [ ] **Step 1: Replace the contents**

Overwrite `README.md`:

````markdown
# lovable-reference-implementation

A reference implementation for teams building **vanilla React (Vite) SPAs**
that authenticate users against Okta via OIDC, gate every route behind that
session, and call a GraphQL API via Apollo Client using the user's Okta
access token. Built with:

- **Vite 5** + **React 18** + **TypeScript** + **Tailwind 3** + **shadcn/ui**
- **react-oidc-context** (built on `oidc-client-ts`) for the OIDC client
- **Apollo Client 4** for the GraphQL client
- **React Router 6** for route-level auth gating
- **Vitest** for tests

For the equivalent setup using Next.js + Auth.js + RSC, see the sibling repo
`nextjs-reference-implementation`.

---

## Architecture at a glance

```
                ┌──────────────┐
                │   Browser    │
                └──────┬───────┘
                       │
                       ▼
       ┌──────────────────────────────────┐
       │ <MatthewsAuthGraphqlProvider>    │  in src/App.tsx
       │   ├─ AuthProvider (Okta OIDC)    │  react-oidc-context
       │   └─ ApolloProvider              │  authLink + refreshLink + httpLink
       └──────────────┬───────────────────┘
                      │
                      ▼
       ┌──────────────────────────────────┐
       │ <RequireAuth>                    │  signinRedirect → Okta hosted login
       └──────────────┬───────────────────┘
                      │
                      ▼
        useQuery / useMutation / useSuspenseQuery
                      │
                      ▼
              Bearer = user.access_token
                      │
                      ▼
              VITE_GRAPHQL_API_URL

  All wired in: src/lib/matthews-auth-graphql/
```

---

## Public surface

```ts
import {
  MatthewsAuthGraphqlProvider,
  RequireAuth,
  LoginCallback,
  useAuth,
} from "@/lib/matthews-auth-graphql";
```

| Export | Use |
|---|---|
| `MatthewsAuthGraphqlProvider` | Wrap once in `App.tsx` above your routes |
| `RequireAuth` | Route element that gates protected routes (auto-redirects to Okta's hosted sign-in) |
| `LoginCallback` | Route element for `redirect_uri` (typically `/callback`) |
| `useAuth` | Re-exported from `react-oidc-context` for session metadata |

App builders import `useQuery` / `useMutation` / `useSuspenseQuery` directly from `@apollo/client/react`.

---

## Local setup

```bash
# Install dependencies
npm install

# Copy env template and fill in the Okta values
cp .env.example .env.local
# edit .env.local — see table below

# Start the dev server (port 8080 — must match VITE_OKTA_REDIRECT_URI)
npm run dev
```

| Variable | Purpose |
|---|---|
| `VITE_OKTA_ISSUER` | Base Okta domain, e.g. `https://your-org.okta.com` — **no** `/oauth2/default` suffix. Uses the Org Authorization Server. |
| `VITE_OKTA_CLIENT_ID` | Okta OIDC public client ID. |
| `VITE_OKTA_REDIRECT_URI` | Where Okta sends the user after consent. Must match the Okta app's Sign-in redirect URI. Locally: `http://localhost:8080/callback`. |
| `VITE_GRAPHQL_API_URL` | Browser-reachable GraphQL endpoint. |

If you don't own the Okta tenant, ask whoever administers it for `VITE_OKTA_ISSUER` and `VITE_OKTA_CLIENT_ID`, and have them add `http://localhost:8080/callback` (and your deployed callback URL) to the app's Sign-in redirect URIs.

Visit `http://localhost:8080`:

1. `<RequireAuth>` finds no session and redirects to Okta's hosted sign-in page.
2. After consent you land on `/callback` briefly, then on `/` with the demo page.
3. Open DevTools → Network → `VITE_GRAPHQL_API_URL` request: the `Authorization: Bearer …` header carries the Okta access token.

---

## Token refresh flow

1. **Initial sign-in.** `react-oidc-context` runs the OIDC code-exchange via `oidc-client-ts` and stores `access_token` + `refresh_token` + `expires_at` in `localStorage`.
2. **Pre-emptive renewal.** With `automaticSilentRenew: true`, `oidc-client-ts` schedules a refresh shortly before expiry and rotates the access token transparently.
3. **Reactive renewal on 401.** If a request goes out with a just-expired token and the API returns 401, the Apollo `refreshLink` calls `auth.signinSilent()`, updates the bearer header, and retries the operation **once**. A second 401 bubbles up.

`oidc-client-ts` internally serializes silent-renew calls, so concurrent refreshes can't fight each other (the equivalent of the nextjs `inflightRefreshes` map).

If a refresh ultimately fails — e.g. the Okta refresh token has been revoked — `useAuth().error` surfaces the failure. The Sign-out button (or any code that calls `auth.removeUser()`) clears the local session and the user can re-authenticate.

---

## Sign-out behavior

Sign-out is **local-only** by design: clicking **Sign out** clears this app's stored OIDC session and reloads `/`. The user's **Okta session is untouched** — they remain signed in to Okta and to every other Okta-backed application.

Caveat: with no intermediate "you're signed out" page, the reload re-runs `<RequireAuth>` which redirects to Okta. Because the SSO session is still alive, Okta silently re-issues a code and the user is signed back in immediately — the button looks like a no-op. This is the documented tradeoff of local-only logout without an intermediate landing page; matches common corporate-SSO patterns (Salesforce, Slack Enterprise, etc.) where "Sign out of App X" doesn't kill the SSO session.

For **federated logout** (kiosk/shared-machine scenarios where the SSO session must end too), redirect after `removeUser()` to `${VITE_OKTA_ISSUER}/oauth2/v1/logout?id_token_hint=…&post_logout_redirect_uri=…`. You'll need to capture `id_token` from the OIDC user object and add the post-logout URL to Okta's Sign-out redirect URIs.

---

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Vite dev server on `:8080` |
| `npm run build` | Production build |
| `npm run preview` | Preview the production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run the Vitest unit suite |
| `npm run test:watch` | Run Vitest in watch mode |

---

## Testing

`npm test` runs the Vitest unit suite. The suite covers the testable units of the package: `env.ts`, the Apollo link chain (token attach + 401-retry-once + give-up-on-second-401), and the `<RequireAuth>` route guard. The end-to-end auth flow against a real Okta tenant is out of scope.

---

## Security notes

- Tokens are stored in `localStorage` via `oidc-client-ts`'s `WebStorageStateStore`. This is the standard SPA pattern; if your threat model excludes XSS, this is fine. If you have stricter requirements, swap `WebStorageStateStore` for an in-memory store (sessions won't survive reloads) or move auth behind a backend-for-frontend.
- Access and refresh tokens never appear in the page HTML.
- `<RequireAuth>` is a client-side gate. The authoritative check is the GraphQL API rejecting requests without a valid bearer — never trust the SPA gate alone for sensitive data.
- Sign-out is local-only — see [Sign-out behavior](#sign-out-behavior).
````

- [ ] **Step 2: Commit**

```bash
git add README.md
```

```bash
git commit -m "docs: rewrite README as SPA reference"
```

---

## Task 23: Final verification

End-to-end checks before declaring done.

- [ ] **Step 1: Lint**

Run: `npm run lint`
Expected: No errors.

If errors trace to imports the existing ESLint config doesn't recognize (e.g. `@apollo/client/react`), fix them — don't disable rules.

- [ ] **Step 2: Type-check**

Run: `npx tsc --noEmit`
Expected: No errors.

- [ ] **Step 3: Test suite**

Run: `npm test`
Expected: PASS. Should include tests for `env`, `apollo-client`, `require-auth`, plus the original `example.test.ts`.

- [ ] **Step 4: Build**

Run: `npm run build`
Expected: Builds successfully. No warnings about unresolved imports or missing exports.

- [ ] **Step 5: Manual smoke test**

Run: `npm run dev`

In a fresh `.env.local` with valid Okta + GraphQL values:

1. Visit `http://localhost:8080` — should redirect to `/login`.
2. Click "Sign in with Okta" — should land on Okta hosted login.
3. After consent — should land on `/callback` briefly, then `/` showing the demo page with the user's name in the heading.
4. Open DevTools → Network → see the GraphQL request includes `Authorization: Bearer …`.
5. Each card 1–6 should render without errors. (Card content depends on the GraphQL API's actual schema; cards may show server errors if the API doesn't expose the example schema. That's expected — it's a real API.)
6. Click Sign out — should land on `/logged-out`.
7. Click "Sign back in" — should land back on `/login`. SSO may re-authenticate immediately if the Okta session is still alive.

**If any step fails, debug before merging. Check:**
- DevTools console for OIDC errors (most common: callback URL mismatch, missing `offline_access` scope on the Okta app)
- Network tab for the `/.well-known/openid-configuration` fetch — confirms the issuer URL works
- `localStorage` for the OIDC user record under key `oidc.user:<issuer>:<client_id>`

This is a UI/integration check that can't be automated in this repo without a fake Okta — note any failures honestly rather than claiming success.

---

## Self-review notes

- **Spec coverage:** Every requirement from the brainstorming conversation maps to a task: package collapsed to single import (Tasks 3–8), umbrella provider (Task 5), `<RequireAuth>` auto-redirecting to Okta (Task 6), `<LoginCallback>` (Task 7), 6-card demo page mirroring nextjs (Tasks 9–17), App wiring (Task 18), env (Tasks 19–20), agent rules (Task 21), README (Task 22), verification (Task 23). Dropped: nextjs Cards 1 and 6, plus `/login` and `/logged-out` pages (use Okta's hosted UI directly).
- **Type consistency:** `AuthBridge` shape (`getAccessToken`, `refresh`) is used identically in Tasks 4 and 5. `MatthewsAuthGraphqlProvider`, `RequireAuth`, `LoginCallback`, `useAuth` named consistently across Tasks 5–8, 17, 18.
- **Placeholder scan:** No "TBD", no "implement later", no "similar to Task N", no bare "add error handling" instructions. Every code step shows the actual code.
- **Frequent commits:** Each task ends in a commit. 23 commits total — small, focused, individually revertable.
