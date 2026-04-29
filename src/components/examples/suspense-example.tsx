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
        fallback={<p className="text-sm text-muted-foreground">Loading…</p>}
      >
        <NotificationsView />
      </Suspense>
    </div>
  );
}
