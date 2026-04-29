import { type ReactNode } from "react";
import { AuthProvider, type AuthProviderProps } from "react-oidc-context";
import { WebStorageStateStore } from "oidc-client-ts";
import { ApolloProviderWithAuth } from "./apollo-client";

const OKTA_SCOPES = "openid profile email offline_access";

// VITE_OKTA_REDIRECT_URI is intentionally NOT required: it can be derived
// from the current origin. The other three are user-supplied secrets/URLs
// with no safe default.
const REQUIRED_ENV_VARS = [
  "VITE_OKTA_ISSUER",
  "VITE_OKTA_CLIENT_ID",
  "VITE_GRAPHQL_API_URL",
] as const;

function getMissingEnvVars(): string[] {
  return REQUIRED_ENV_VARS.filter((name) => !import.meta.env[name]);
}

function buildOidcConfig(): AuthProviderProps {
  // Default the redirect URI to ${origin}/api/auth/callback/okta — works
  // out-of-the-box for any localhost or deployed origin without explicit
  // configuration. Override with VITE_OKTA_REDIRECT_URI if you need a
  // different path (and update the LoginCallback route in App.tsx to match).
  const redirectUri =
    import.meta.env.VITE_OKTA_REDIRECT_URI ||
    `${window.location.origin}/api/auth/callback/okta`;

  return {
    authority: import.meta.env.VITE_OKTA_ISSUER as string,
    client_id: import.meta.env.VITE_OKTA_CLIENT_ID as string,
    redirect_uri: redirectUri,
    post_logout_redirect_uri: window.location.origin,
    scope: OKTA_SCOPES,
    // Use the refresh_token grant for silent renew (we requested
    // offline_access). Without this flag oidc-client-ts falls back to an
    // iframe-based silent renew which third-party-cookie restrictions break
    // in modern browsers.
    automaticSilentRenew: true,
    // Persist the session across page reloads. Default is in-memory only,
    // which means a hard refresh kicks the user back to the sign-in flow.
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

const MATTHEWS_PORTAL_URL =
  "https://portal.matthews.com/console/builder/apps";

function MissingEnvScreen({ missing }: { missing: string[] }) {
  return (
    <main className="mx-auto max-w-2xl space-y-4 p-6">
      <h1 className="text-2xl font-semibold">Configuration required</h1>
      <p className="text-sm text-muted-foreground">
        The matthews-auth-graphql provider can&rsquo;t boot because the
        following environment variables aren&rsquo;t set. Add them to{" "}
        <code className="rounded bg-muted px-1.5 py-0.5">.env.local</code> at
        the project root and restart the dev server.
      </p>
      <ul className="space-y-1.5">
        {missing.map((name) => (
          <li key={name}>
            <code className="rounded bg-muted px-1.5 py-0.5 text-sm font-semibold">
              {name}
            </code>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted-foreground">
        Get these values from the Matthews portal:{" "}
        <a
          href={MATTHEWS_PORTAL_URL}
          className="font-medium underline underline-offset-2"
          target="_blank"
          rel="noreferrer"
        >
          {MATTHEWS_PORTAL_URL}
        </a>
        . Choose your app, copy the values from the configuration screen, and
        paste them into <code className="rounded bg-muted px-1.5 py-0.5">.env.local</code>.
      </p>
      <p className="text-sm text-muted-foreground">
        See{" "}
        <code className="rounded bg-muted px-1.5 py-0.5">.env.example</code>{" "}
        for the full list and the README&rsquo;s &ldquo;Local setup&rdquo;
        section for additional context.
      </p>
    </main>
  );
}

export function MatthewsAuthGraphqlProvider({
  children,
}: {
  children: ReactNode;
}) {
  const missing = getMissingEnvVars();
  if (missing.length > 0) {
    return <MissingEnvScreen missing={missing} />;
  }
  return (
    <AuthProvider {...buildOidcConfig()}>
      <ApolloProviderWithAuth>{children}</ApolloProviderWithAuth>
    </AuthProvider>
  );
}
