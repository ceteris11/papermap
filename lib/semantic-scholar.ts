const MIN_REQUEST_INTERVAL_MS = 1_100;
const MAX_RATE_LIMIT_RETRIES = 3;

let nextRequestAt = 0;
let requestQueue: Promise<void> = Promise.resolve();

export function semanticScholarHeaders(extra: Record<string, string> = {}) {
  const apiKey = process.env.SEMANTIC_SCHOLAR_API_KEY?.trim();
  return {
    Accept: "application/json",
    "User-Agent": "Papermap prototype/0.4",
    ...(apiKey ? { "x-api-key": apiKey } : {}),
    ...extra,
  };
}

export function semanticScholarFetch(input: string, init: RequestInit = {}) {
  const scheduled = requestQueue.then(async () => {
    let response: Response;

    for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt += 1) {
      if (attempt > 0) {
        nextRequestAt = Math.max(nextRequestAt, Date.now() + MIN_REQUEST_INTERVAL_MS);
      }
      const waitMs = Math.max(0, nextRequestAt - Date.now());
      if (waitMs) await new Promise((resolve) => setTimeout(resolve, waitMs));
      nextRequestAt = Date.now() + MIN_REQUEST_INTERVAL_MS;
      response = await fetch(input, init);

      if (response.status !== 429 || attempt === MAX_RATE_LIMIT_RETRIES) {
        return response;
      }
      await response.body?.cancel();
    }

    throw new Error("Semantic Scholar retry loop ended unexpectedly.");
  });

  requestQueue = scheduled.then(() => undefined, () => undefined);
  return scheduled;
}
