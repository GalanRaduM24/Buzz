// Deterministic backend tests may reach their loopback test servers only.
const original = globalThis.fetch;
globalThis.fetch = (input, ...args) => {
  const url = new URL(
    typeof input === "string" || input instanceof URL ? input : input.url,
  );
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
    throw new Error(
      `External network is disabled in CI tests: ${url.hostname}`,
    );
  return original(input, ...args);
};
