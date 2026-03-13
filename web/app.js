const $ = (id) => document.getElementById(id);

const directionEl = $("direction");
const inputEl = $("input");
const outputEl = $("output");
const runBtn = $("run");
const clearBtn = $("clear");

let abortController = null;

function append(text) {
  outputEl.textContent += text;
}

function setOutput(text) {
  outputEl.textContent = text;
}

async function run() {
  if (abortController) {
    abortController.abort();
  }

  const direction = directionEl.value;
  const input = inputEl.value;

  setOutput("");

  abortController = new AbortController();

  const resp = await fetch("/api/translate/stream", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ direction, input }),
    signal: abortController.signal
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => "");
    setOutput(`请求失败：${resp.status} ${resp.statusText}\n${text}`);
    return;
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    let idx;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const raw = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);

      const lines = raw.split("\n");
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const payload = line.slice(5).trim();
        if (!payload) continue;

        let msg;
        try {
          msg = JSON.parse(payload);
        } catch {
          continue;
        }

        if (msg.type === "delta") {
          append(msg.delta);
        } else if (msg.type === "error") {
          append(`\n\n[ERROR] ${msg.error}`);
        }
      }
    }
  }
}

runBtn.addEventListener("click", () => {
  run().catch((e) => {
    setOutput(`[ERROR] ${e?.message || String(e)}`);
  });
});

clearBtn.addEventListener("click", () => {
  if (abortController) abortController.abort();
  inputEl.value = "";
  setOutput("");
});
