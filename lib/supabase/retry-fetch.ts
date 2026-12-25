const RETRY_DELAYS_MS = [500, 1000, 2000];

/**
 * Right after signing in, Supabase sometimes rejects the new token because the clock of the
 * answering server is slightly behind ("JWT issued at future"). The request was not executed,
 * so it is safe to repeat it, also for changes.
 */
async function isTokenTooNew(response: Response): Promise<boolean> {
  if (response.status !== 401) {
    return false;
  }
  try {
    const body = await response.clone().json();
    return body?.code === "PGRST303" && /issued at future/i.test(body.message);
  } catch {
    return false;
  }
}

export function createRetryFetch(
  doFetch: typeof fetch = (input, init) => fetch(input, init),
  delays: number[] = RETRY_DELAYS_MS
): typeof fetch {
  return async (input, init) => {
    let response = await doFetch(input, init);
    for (const delay of delays) {
      if (!(await isTokenTooNew(response))) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, delay));
      response = await doFetch(input, init);
    }
    return response;
  };
}
