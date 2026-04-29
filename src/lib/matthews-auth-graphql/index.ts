export { MatthewsAuthGraphqlProvider } from "./provider";
export { RequireAuth } from "./require-auth";
export { LoginCallback } from "./login-callback";

// Re-export so app builders import session metadata (user.profile, etc.)
// from the package, not directly from react-oidc-context — keeps the
// dependency on the OIDC library swappable from a single place.
export { useAuth } from "react-oidc-context";
