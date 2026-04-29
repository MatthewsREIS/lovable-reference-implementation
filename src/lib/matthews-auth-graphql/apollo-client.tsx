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
  HttpLink,
  InMemoryCache,
} from "@apollo/client";
import { ApolloProvider } from "@apollo/client/react";
import { ServerError } from "@apollo/client/errors";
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
    if (ctx._refreshed) return;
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
    httpLink ?? new HttpLink({ uri: requiredEnv("VITE_GRAPHQL_API_URL") });

  return new ApolloClient({
    cache: new InMemoryCache(),
    link: ApolloLink.from([authLink, refreshLink, terminating]),
  });
}

/**
 * Bridges react-oidc-context's useAuth() into the Apollo link chain.
 *
 * Token ref pattern: a ref gives the link chain a stable handle to a value
 * the React tree keeps fresh via useEffect. Writing to refs in render is
 * disallowed by React Compiler, so we update in an effect — children mount
 * after this effect runs, so the very first query already sees the populated
 * token.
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return <ApolloProvider client={client}>{children}</ApolloProvider>;
}
