import { describe, expect, it, vi } from "vitest";
import { gql, ApolloLink, Observable } from "@apollo/client";
import { ServerError } from "@apollo/client/errors";
import { makeApolloClient } from "./apollo-client";

const PING = gql`
  query Ping {
    ping
  }
`;

function makeMockHttpLink(
  responses: Array<{ kind: "data"; data: unknown } | { kind: "401" }>,
) {
  let i = 0;
  const calls: Array<{ authorization: string | undefined }> = [];
  const link = new ApolloLink((operation) => {
    const headers = (operation.getContext().headers ?? {}) as Record<
      string,
      string
    >;
    calls.push({ authorization: headers.authorization });
    const r = responses[i++];
    if (!r) throw new Error("no more mock responses");
    return new Observable((observer) => {
      if (r.kind === "data") {
        observer.next({ data: r.data });
        observer.complete();
      } else {
        observer.error(
          new ServerError("Unauthorized", {
            response: new Response("", { status: 401 }),
            bodyText: "",
          }),
        );
      }
    });
  });
  return { link, calls };
}

describe("makeApolloClient", () => {
  it("attaches the current access token as Bearer", async () => {
    const { link: http, calls } = makeMockHttpLink([
      { kind: "data", data: { ping: "pong" } },
    ]);
    const client = makeApolloClient({
      bridge: {
        getAccessToken: () => "tok-A",
        refresh: vi.fn(),
      },
      httpLink: http,
    });

    const res = await client.query({ query: PING, fetchPolicy: "no-cache" });

    expect(res.data).toEqual({ ping: "pong" });
    expect(calls).toEqual([{ authorization: "Bearer tok-A" }]);
  });

  it("retries once with refreshed token after a 401", async () => {
    const { link: http, calls } = makeMockHttpLink([
      { kind: "401" },
      { kind: "data", data: { ping: "pong" } },
    ]);
    let token = "tok-A";
    const refresh = vi.fn(async () => {
      token = "tok-B";
      return token;
    });
    const client = makeApolloClient({
      bridge: {
        getAccessToken: () => token,
        refresh,
      },
      httpLink: http,
    });

    const res = await client.query({ query: PING, fetchPolicy: "no-cache" });

    expect(res.data).toEqual({ ping: "pong" });
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([
      { authorization: "Bearer tok-A" },
      { authorization: "Bearer tok-B" },
    ]);
  });

  it("does not retry a second time after a second 401", async () => {
    const { link: http, calls } = makeMockHttpLink([
      { kind: "401" },
      { kind: "401" },
    ]);
    const refresh = vi.fn(async () => "tok-B");
    const client = makeApolloClient({
      bridge: {
        getAccessToken: () => "tok-A",
        refresh,
      },
      httpLink: http,
    });

    await expect(
      client.query({ query: PING, fetchPolicy: "no-cache" }),
    ).rejects.toThrow();

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(calls).toHaveLength(2);
  });

  it("does not attach a header when no token is available", async () => {
    const { link: http, calls } = makeMockHttpLink([
      { kind: "data", data: { ping: "pong" } },
    ]);
    const client = makeApolloClient({
      bridge: {
        getAccessToken: () => undefined,
        refresh: vi.fn(),
      },
      httpLink: http,
    });

    await client.query({ query: PING, fetchPolicy: "no-cache" });
    expect(calls[0].authorization).toBeUndefined();
  });
});
