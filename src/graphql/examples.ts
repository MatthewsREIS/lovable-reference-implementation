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
