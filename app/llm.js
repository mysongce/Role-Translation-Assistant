const { setTimeout: delay } = require("node:timers/promises");

function getEnv(name, fallback = "") {
  return process.env[name] ?? fallback;
}

function isMockEnabled() {
  return getEnv("MOCK_LLM") === "1" || !getEnv("OPENAI_API_KEY");
}

async function* mockStream(text) {
  const chunks = (text || "").match(/.{1,24}/g) || [];
  for (const chunk of chunks) {
    await delay(30);
    yield chunk;
  }
}

function buildMockOutput({ direction, input }) {
  if (direction === "pm_to_eng") {
    return (
      "【需求目标摘要】\n" +
      "- 目标：提升用户停留/转化（需确认指标口径）\n\n" +
      "【功能拆解】\n" +
      "- 入口：App首页/详情页（假设）\n" +
      "- 触发：用户打开页面即展示推荐\n" +
      "- 边界：新用户冷启动、无历史数据\n\n" +
      "【技术实现建议】\n" +
      "- 算法候选：内容推荐/协同过滤/规则+模型混合\n" +
      "- 数据：行为日志(曝光/点击/停留)、内容画像\n" +
      "- 接口：/recommend?user_id=... 返回 item 列表\n\n" +
      "【非功能性要求】\n" +
      "- 实时性：T+0 还是 T+1（需确认）\n" +
      "- 性能：P95<200ms（建议）\n\n" +
      "【工作量粗估】\n" +
      "- 后端：3-5天；前端：1-2天；数据：3-7天；测试：1-2天（仅示例）\n\n" +
      "【需要产品澄清的问题】\n" +
      "- 推荐目标是什么？停留/点击/转化？\n" +
      "- 推荐位置与流量占比？\n" +
      "- 是否允许个性化？隐私合规要求？\n\n" +
      `【原文】${input}`
    );
  }

  return (
    "【结论摘要】\n" +
    "- 性能优化可能让页面/接口更快更稳，从而提升体验并降低成本（需数据验证）\n\n" +
    "【用户体验变化】\n" +
    "- 页面加载更快、峰值更不容易卡顿\n\n" +
    "【业务价值】\n" +
    "- 同样成本承载更多用户/活动流量；减少性能问题导致的流失\n\n" +
    "【风险与边界】\n" +
    "- 需要回归验证关键链路；提供回滚方案\n\n" +
    "【建议的验证指标/埋点】\n" +
    "- 接口P95/P99、错误率、核心页面首屏时间、转化漏斗\n\n" +
    "【需要产品决策/支持的问题】\n" +
    "- 期望优先保障的核心场景/指标是哪一个？\n\n" +
    `【原文】${input}`
  );
}

async function* openAICompatibleChatCompletionsStream({ baseUrl, apiKey, model, messages }) {
  const url = `${baseUrl.replace(/\/$/, "")}/chat/completions`;
  const resp = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.2,
      stream: true
    })
  });

  if (!resp.ok || !resp.body) {
    const errText = await resp.text().catch(() => "");
    throw new Error(`LLM request failed: ${resp.status} ${resp.statusText} ${errText}`);
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });

    // OpenAI streaming is SSE-like: lines separated by \n
    let lineEnd;
    while ((lineEnd = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, lineEnd).trimEnd();
      buffer = buffer.slice(lineEnd + 1);

      if (!line.startsWith("data:")) continue;
      const data = line.slice("data:".length).trim();
      if (!data) continue;
      if (data === "[DONE]") return;

      let parsed;
      try {
        parsed = JSON.parse(data);
      } catch {
        continue;
      }

      const delta = parsed?.choices?.[0]?.delta?.content;
      if (typeof delta === "string" && delta.length > 0) {
        yield delta;
      }
    }
  }
}

async function* translateStream({ direction, input, messages }) {
  if (isMockEnabled()) {
    const out = buildMockOutput({ direction, input });
    yield* mockStream(out);
    return;
  }

  const apiKey = getEnv("OPENAI_API_KEY");
  const baseUrl = getEnv("OPENAI_BASE_URL", "https://api.openai.com/v1");
  const model = getEnv("OPENAI_MODEL", "gpt-4o-mini");

  yield* openAICompatibleChatCompletionsStream({ baseUrl, apiKey, model, messages });
}

module.exports = {
  translateStream,
  isMockEnabled
};
