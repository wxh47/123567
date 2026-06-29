/**
 * AI Analysis Module — loads real user analysis data from backend API.
 */
window.AI_ANALYSIS_CONFIG = {
  navLabel: "AI分析",
  title: "AI 游戏偏好分析",
  subtitle: "基于游戏库、游玩时长、评分和浏览行为，生成可解释的推荐依据。",
  cards: [
    { title: "偏好画像", text: "统计常玩标签、价格区间、好评率偏好和题材倾向。" },
    { title: "推荐原因", text: "解释每个推荐游戏来自哪些相似标签、游玩时长或行为信号。" },
    { title: "冷启动建议", text: "当用户数据不足时，优先结合高分游戏、热门标签和 Steam 库匹配结果。" },
  ],
  recommendedGames: [],
  prefChart: [],
  preferredGames: [],
};

function getExcludeParam() {
  try {
    const raw = localStorage.getItem("steam_analysis_dismissed_preferred");
    const ids = raw ? JSON.parse(raw) : [];
    return ids.length ? "&exclude_appids=" + ids.join(",") : "";
  } catch { return ""; }
}

window.loadAiAnalysisData = async function (userId) {
  const fallback = {
    title: `${userId} 的偏好画像`,
    subtitle: window.AI_ANALYSIS_CONFIG.subtitle,
    cards: window.AI_ANALYSIS_CONFIG.cards,
    recommendedGames: [],
    prefChart: [],
    preferredGames: [],
  };
  const excl = getExcludeParam();
  try {
    const [profileResp, recommendResp, preferredResp] = await Promise.all([
      fetch(`/api/analysis/profile?user_id=${encodeURIComponent(userId)}${excl}`, { signal: AbortSignal.timeout(5000) }),
      fetch(`/api/analysis/recommend?user_id=${encodeURIComponent(userId)}&limit=8${excl}`, { signal: AbortSignal.timeout(5000) }),
      fetch(`/api/analysis/preferred?user_id=${encodeURIComponent(userId)}&limit=20${excl}`, { signal: AbortSignal.timeout(5000) }),
    ]);
    const p = profileResp.ok ? await profileResp.json() : null;
    const rec = recommendResp.ok ? await recommendResp.json() : { items: [] };
    const pref = preferredResp.ok ? await preferredResp.json() : { items: [] };

    if (!p || p.cold_start || p.total_events === 0) {
      return { ...fallback, cards: [
        { title: "数据不足", text: "还没有足够的交互数据。浏览一些游戏后，AI 分析将自动生成偏好画像。" },
        { title: "快速开始", text: "在「商店」页面浏览游戏、进入详情页查看，系统会自动记录行为。" },
        { title: "冷启动推荐", text: "目前基于社区高分游戏推荐。交互越多，推荐越精准。" },
      ], recommendedGames: rec.items || [], preferredGames: pref.items || [] };
    }
    return {
      title: `${userId} 的偏好画像`,
      subtitle: `共 ${p.total_events} 次交互 · 置信度: ${p.confidence}`,
      cards: buildCards(p), profile: p,
      prefChart: buildChart(p),
      recommendedGames: rec.items || [],
      preferredGames: pref.items || [],
    };
  } catch { return fallback; }
};

function buildCards(p) {
  const c = [];
  const prefs = p.preferences || {};
  const beh = p.behaviour || {};
  if (prefs.tags?.length) c.push({ title: "偏好标签", text: prefs.tags.slice(0, 6).map(t => t.tag).join("、") });
  if (prefs.genres?.length) c.push({ title: "游戏类型", text: prefs.genres.slice(0, 4).map(g => g.genre).join("、") });
  if (prefs.developers?.length) c.push({ title: "常玩游戏商", text: prefs.developers.slice(0, 3).map(d => d.name).join("、") });
  if (beh.price_range) c.push({ title: "消费倾向", text: `${beh.price_range.label}（免费 ${beh.price_range.free_pct}% / 付费 ${beh.price_range.paid_pct}%）` });
  if (beh.rating_behaviour?.count > 0) c.push({ title: "评分习惯", text: `${beh.rating_behaviour.label}，平均 ${beh.rating_behaviour.avg} 分` });
  if (beh.playtime_estimate?.count > 0) c.push({ title: "浏览深度", text: `${beh.playtime_estimate.label}，平均停留 ${beh.playtime_estimate.avg_sec} 秒` });
  if (p.event_summary) {
    const names = {"purchase":"购买","rating":"评分","click":"点击","stay":"停留","view":"浏览","library_sync":"同步库","login":"登录"};
    c.push({ title: "行为分布", text: Object.entries(p.event_summary).map(([k, v]) => `${names[k]||k}: ${v}次`).join(" · ") });
  }
  return c.slice(0, 8);
}

function buildChart(p) {
  const tags = p.preferences?.tags || [];
  return tags.slice(0, 8).map(t => ({ tag: t.tag, pct: t.pct }));
}
