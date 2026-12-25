import { describe, expect, it, vi } from "vitest";
import { createRetryFetch } from "@/lib/supabase/retry-fetch";

const rejected = (message = "JWT issued at future") =>
  new Response(JSON.stringify({ code: "PGRST303", details: null, hint: null, message }), { status: 401 });

const setup = (...responses: Response[]) => {
  const doFetch = vi.fn<typeof fetch>();
  responses.forEach((response) => doFetch.mockResolvedValueOnce(response));
  return { doFetch, retryFetch: createRetryFetch(doFetch, [0, 0]) };
};

describe("createRetryFetch", () => {
  it("repeats a request whose token was too new, with the same input", async () => {
    const { doFetch, retryFetch } = setup(rejected(), new Response("[]", { status: 200 }));
    const init = { method: "POST", body: "{}" };
    expect((await retryFetch("https://db.test/rest", init)).status).toBe(200);
    expect(doFetch.mock.calls).toEqual([["https://db.test/rest", init], ["https://db.test/rest", init]]);
  });

  it("gives up after the last delay and leaves the answer readable", async () => {
    const { doFetch, retryFetch } = setup(rejected(), rejected(), rejected());
    const response = await retryFetch("https://db.test/rest");
    expect(doFetch).toHaveBeenCalledTimes(3);
    expect((await response.json()).code).toBe("PGRST303");
  });

  it.each([
    ["an expired token", () => rejected("JWT expired")],
    ["a 401 without JSON", () => new Response("no", { status: 401 })],
    ["a server error", () => new Response("{}", { status: 500 })],
    ["a success", () => new Response("[]", { status: 200 })],
  ])("does not repeat %s", async (_name, response) => {
    const { doFetch, retryFetch } = setup(response());
    await retryFetch("https://db.test/rest");
    expect(doFetch).toHaveBeenCalledTimes(1);
  });
});
