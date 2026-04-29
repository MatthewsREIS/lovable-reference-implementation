import { Navigate } from "react-router-dom";
import { useAuth } from "react-oidc-context";

/**
 * Handles the OIDC redirect callback. Mounted at redirect_uri (typically
 * /callback). The <AuthProvider> auto-detects `code` and `state` query
 * params on this URL and runs the token exchange; we just render a simple
 * status while it does, then bounce home.
 *
 * On error, render the message and a link back to the home page (which
 * will re-trigger the sign-in flow via RequireAuth). We intentionally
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
        <a href="/" className="text-sm underline">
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
