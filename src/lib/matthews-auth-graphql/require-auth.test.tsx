import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { RequireAuth } from "./require-auth";

vi.mock("react-oidc-context", () => ({
  useAuth: vi.fn(),
}));

import { useAuth } from "react-oidc-context";

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={<RequireAuth />}>
          <Route path="/protected" element={<div>protected content</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("RequireAuth", () => {
  it("renders the outlet when authenticated", () => {
    const signinRedirect = vi.fn();
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: true,
      isLoading: false,
      activeNavigator: undefined,
      signinRedirect,
    } as unknown as ReturnType<typeof useAuth>);

    renderAt("/protected");
    expect(screen.getByText("protected content")).toBeInTheDocument();
    expect(signinRedirect).not.toHaveBeenCalled();
  });

  it("calls signinRedirect when unauthenticated and renders nothing", () => {
    const signinRedirect = vi.fn().mockResolvedValue(undefined);
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      activeNavigator: undefined,
      signinRedirect,
    } as unknown as ReturnType<typeof useAuth>);

    renderAt("/protected");
    expect(signinRedirect).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("protected content")).not.toBeInTheDocument();
  });

  it("renders nothing while session is loading and does not redirect", () => {
    const signinRedirect = vi.fn();
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      isLoading: true,
      activeNavigator: undefined,
      signinRedirect,
    } as unknown as ReturnType<typeof useAuth>);

    renderAt("/protected");
    expect(screen.queryByText("protected content")).not.toBeInTheDocument();
    expect(signinRedirect).not.toHaveBeenCalled();
  });

  it("does not call signinRedirect again while a redirect is already in flight", () => {
    const signinRedirect = vi.fn();
    vi.mocked(useAuth).mockReturnValue({
      isAuthenticated: false,
      isLoading: false,
      activeNavigator: "signinRedirect",
      signinRedirect,
    } as unknown as ReturnType<typeof useAuth>);

    renderAt("/protected");
    expect(signinRedirect).not.toHaveBeenCalled();
  });
});
