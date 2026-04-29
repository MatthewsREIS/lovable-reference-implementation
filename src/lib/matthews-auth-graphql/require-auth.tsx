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
    if (!auth.isLoading && !auth.isAuthenticated && !auth.activeNavigator) {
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
