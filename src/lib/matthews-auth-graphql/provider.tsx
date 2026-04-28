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
