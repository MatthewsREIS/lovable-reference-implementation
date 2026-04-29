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
