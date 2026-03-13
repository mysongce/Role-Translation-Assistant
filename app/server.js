const path = require("node:path");
const express = require("express");
require("dotenv").config();

const { buildMessages } = require("./prompts");
const { translateStream, isMockEnabled } = require("./llm");

const app = express();
app.use(express.json({ limit: "1mb" }));

const webDir = path.join(__dirname, "..", "web");
app.use(express.static(webDir));

app.get("/health", (_req, res) => {
  res.json({ ok: true, mock: isMockEnabled() });
});

function validateBody(body) {
  const direction = body?.direction;
  const input = body?.input;

  if (!direction || !["pm_to_eng", "eng_to_pm"].includes(direction)) {
    return { ok: false, error: "direction 必须是 pm_to_eng 或 eng_to_pm" };
  }
  if (typeof input !== "string" || input.trim().length === 0) {
    return { ok: false, error: "input 不能为空" };
  }
  return { ok: true };
}

app.post("/api/translate/stream", async (req, res) => {
  const v = validateBody(req.body);
  if (!v.ok) return res.status(400).json({ error: v.error });

  const { direction, input } = req.body;
  const { messages } = buildMessages({ direction, input });

  res.status(200);
  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  const send = (payload) => {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  send({ type: "meta", direction });

  try {
    for await (const delta of translateStream({ direction, input, messages })) {
      send({ type: "delta", delta });
    }
    send({ type: "done" });
    res.end();
  } catch (err) {
    send({ type: "error", error: err?.message || String(err) });
    res.end();
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
  console.log(`Mock mode: ${isMockEnabled() ? "ON" : "OFF"}`);
});
