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
