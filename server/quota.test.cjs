const { test } = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { quotaStatus } = require("./quota.cjs");
const { createApp } = require("../server.js");

test("quotaStatus counts only today's generations", () => {
  const status = quotaStatus(
    [
      { createdAt: "2026-12-14T01:00:00.000Z" },
      { createdAt: "2026-12-14T23:00:00.000Z" },
      { createdAt: "2026-12-13T23:00:00.000Z" },
    ],
    "2026-12-14",
    2,
  );
  assert.deepEqual(status, {
    used: 2,
    dailyLimit: 2,
    remaining: 0,
    exceeded: true,
  });
});

test("generation stops at the daily limit without calling the provider", async () => {
  let providerCalls = 0;
  const server = createApp({
    database: ":memory:",
    token: "test-token",
    dailyLimit: 2,
    fetchImpl: async () => {
      providerCalls += 1;
      return new Response(new Uint8Array([137, 80, 78, 71]), {
        headers: { "Content-Type": "image/png" },
      });
    },
  }).listen(0, "127.0.0.1");
  await once(server, "listening");
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const account = await fetch(base + "/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Demo",
        email: "quota@example.org",
        password: "A long secure password 42!",
      }),
    });
    assert.equal(account.status, 201);
    const cookie = account.headers.get("set-cookie").split(";")[0];
    const generate = () =>
      fetch(base + "/api/generate-image", {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
          model: "stabilityai/stable-diffusion-xl-base-1.0",
          prompt: "A mountain",
          width: 512,
          height: 512,
        }),
      });
    assert.equal((await generate()).status, 200);
    assert.equal((await generate()).status, 200);
    const blocked = await generate();
    assert.equal(blocked.status, 429);
    assert.match((await blocked.json()).error, /Daily generation limit/);
    assert.equal(providerCalls, 2);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
