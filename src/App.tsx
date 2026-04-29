import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  MatthewsAuthGraphqlProvider,
  RequireAuth,
  LoginCallback,
} from "@/lib/matthews-auth-graphql";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <MatthewsAuthGraphqlProvider>
          <Routes>
            {/* Public OIDC redirect callback. Path matches the nextjs
                sibling's Auth.js handler URL so the same Okta app config
                works for both repos. */}
            <Route
              path="/api/auth/callback/okta"
              element={<LoginCallback />}
            />

            {/* Protected routes */}
            <Route element={<RequireAuth />}>
              <Route path="/" element={<Index />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </MatthewsAuthGraphqlProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
