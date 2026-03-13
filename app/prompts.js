function detectScenario(text) {
  const t = (text || "").toLowerCase();
  const techHints = ["qps", "latency", "数据库", "索引", "redis", "cache", "kafka", "k8s", "docker", "api", "性能", "吞吐", "p99", "gc"];
  const reqHints = ["需求", "用户", "提升", "转化", "留存", "推荐", "增长", "业务", "流程", "体验", "运营", "上线"];

  const techScore = techHints.reduce((s, k) => s + (t.includes(k.toLowerCase()) ? 1 : 0), 0);
  const reqScore = reqHints.reduce((s, k) => s + (t.includes(k.toLowerCase()) ? 1 : 0), 0);

  if (techScore === reqScore) return "unknown";
  return techScore > reqScore ? "technical" : "requirement";
}

function buildMessages({ direction, input }) {
  const scenario = detectScenario(input);

  if (direction === "pm_to_eng") {
    return {
      scenario,
      messages: [
        {
          role: "system",
          content:
            "你是企业协作中的‘沟通翻译助手’。你擅长把产品经理的表述翻译成开发工程师可执行的技术说明。\n" +
            "输出必须结构化、可落地、包含必要的补充信息，并明确不确定点与需要追问的问题。\n" +
            "要求：\n" +
            "1) 先给 1 句话的‘需求目标摘要’\n" +
            "2) 再给‘功能拆解’（用户流程/边界/异常）\n" +
            "3) 给‘技术实现建议’（架构/接口/数据/算法候选）\n" +
            "4) 给‘非功能性要求’（性能/实时性/安全/埋点/灰度）\n" +
            "5) 给‘工作量粗估’（前端/后端/数据/测试/依赖）\n" +
            "6) 给‘需要产品澄清的问题’（3-8条）\n" +
            "注意：不要编造公司特定事实；用‘建议/假设’标注不确定内容。\n" +
            "语言：中文。"
        },
        {
          role: "user",
          content:
            `请把下面的产品描述翻译给开发工程师（场景推断：${scenario}）。\n\n产品输入：\n${input}`
        }
      ]
    };
  }

  if (direction === "eng_to_pm") {
    return {
      scenario,
      messages: [
        {
          role: "system",
          content:
            "你是企业协作中的‘沟通翻译助手’。你擅长把开发工程师的技术方案/优化描述翻译成产品经理能理解的业务语言。\n" +
            "输出要强调：用户体验影响、业务指标价值、风险与上线计划。\n" +
            "要求：\n" +
            "1) 先给 1 句话的‘结论摘要’（对业务意味着什么）\n" +
            "2) 给‘用户体验变化’（速度/稳定性/可用性/可感知点）\n" +
            "3) 给‘业务价值’（留存/转化/成本/规模上限）\n" +
            "4) 给‘风险与边界’（回滚、兼容、可能负面影响）\n" +
            "5) 给‘建议的验证指标/埋点’（3-6条）\n" +
            "6) 给‘需要产品决策/支持的问题’（2-6条）\n" +
            "注意：不要夸大效果；如果只有技术指标（如QPS）要解释其可能对应的用户收益，并说明需要哪些数据验证。\n" +
            "语言：中文。"
        },
        {
          role: "user",
          content:
            `请把下面的技术描述翻译给产品经理（场景推断：${scenario}）。\n\n开发输入：\n${input}`
        }
      ]
    };
  }

  throw new Error(`Unknown direction: ${direction}`);
}

module.exports = { buildMessages, detectScenario };
