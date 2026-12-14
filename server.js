const path = require("node:path");
const express = require("express");
require("dotenv").config({
  path: path.join(__dirname, "config/.env"),
  quiet: true,
});
const { createApp: secureApp, HttpError } = require("./server/http.cjs");
const { quotaStatus } = require("./server/quota.cjs");
const models = new Set([
  "stabilityai/stable-diffusion-xl-base-1.0",
  "stabilityai/stable-diffusion-3-medium-diffusers",
]);
function createApp({
  database = path.join(__dirname, ".data/demo.sqlite"),
  fetchImpl = fetch,
  token = process.env.HF_TOKEN || process.env.api_KEY,
  rateLimit = true,
  dailyLimit = Number(process.env.GENERATION_DAILY_LIMIT || 20),
} = {}) {
  const provider = express();
  provider.use(express.json({ limit: "16kb" }));
  provider.post("/api/generate-image", async (req, res, next) => {
    const ctx = req.domainContext;
    try {
      ctx.requireUser();
      const { model, prompt, width = 512, height = 512 } = req.body || {};
      if (
        !models.has(model) ||
        typeof prompt !== "string" ||
        !prompt.trim() ||
        prompt.length > 1000 ||
        ![432, 512, 768].includes(width) ||
        ![432, 512, 768].includes(height)
      )
        throw new HttpError(
          400,
          "Choose a supported model, a prompt of 1–1000 characters, and valid dimensions.",
        );
      const quota = quotaStatus(
        ctx.rowsFor("generations", ctx.user.id),
        new Date().toISOString().slice(0, 10),
        dailyLimit,
      );
      if (quota.exceeded)
        throw new HttpError(
          429,
          `Daily generation limit of ${dailyLimit} reached. Try again tomorrow.`,
        );
      if (!token)
        throw new HttpError(
          503,
          "Configure HF_TOKEN in the backend environment.",
        );
      const started = Date.now();
      let response;
      try {
        response = await fetchImpl(
          "https://router.huggingface.co/hf-inference/models/" + model,
          {
            method: "POST",
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              inputs: prompt.trim(),
              parameters: { width, height },
            }),
            signal: AbortSignal.timeout(60000),
          },
        );
      } catch {
        throw new HttpError(
          502,
          "Image generation timed out or the provider is unavailable.",
        );
      }
      if (!response.ok)
        throw new HttpError(
          502,
          "The provider request failed. Check model availability and token permissions.",
        );
      const type = response.headers.get("content-type") || "";
      if (!type.startsWith("image/") || !response.body)
        throw new HttpError(502, "The provider did not return an image.");
      if (
        Number(response.headers.get("content-length") || 0) >
        20 * 1024 * 1024
      )
        throw new HttpError(502, "The provider image is too large.");
      const reader = response.body.getReader(),
        parts = [];
      let size = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          size += value.length;
          if (size > 20 * 1024 * 1024) {
            await reader.cancel();
            throw new HttpError(502, "The provider image is too large.");
          }
          parts.push(Buffer.from(value));
        }
      } finally {
        reader.releaseLock();
      }
      if (!size)
        throw new HttpError(502, "The provider returned an empty image.");
      ctx.saveRecord(
        "generations",
        {
          prompt: prompt.trim(),
          model,
          width,
          height,
          bytes: size,
          durationMs: Date.now() - started,
        },
        ctx.user.id,
      );
      res
        .set("Content-Type", type)
        .set("Cache-Control", "no-store")
        .send(Buffer.concat(parts));
    } catch (error) {
      next(error);
    }
  });
  provider.use((error, req, res, next) =>
    res
      .status(error.status || 500)
      .json({
        error: error.status ? error.message : "Unable to process the request.",
      }),
  );
  return secureApp({
    root: path.join(__dirname, "public"),
    database,
    workspace: require("./server/workspace.cjs"),
    rateLimit,
    extraRoute: async (req, res, url, ctx) => {
      if (url.pathname !== "/api/generate-image") return false;
      if (req.method !== "POST")
        throw new HttpError(405, "Method not allowed.");
      ctx.requireUser();
      req.domainContext = ctx;
      await new Promise((resolve) => {
        res.once("finish", resolve);
        res.once("close", resolve);
        provider(req, res);
      });
      return true;
    },
  });
}
if (require.main === module) {
  const port = Number(process.env.PORT || 3000);
  // Loopback by default for local use; hosts such as Render set HOST=0.0.0.0.
  const host = process.env.HOST || "127.0.0.1";
  createApp().listen(port, host, () =>
    console.log(`AI Image Generator listening on ${host}:${port}`),
  );
}
module.exports = { createApp };
