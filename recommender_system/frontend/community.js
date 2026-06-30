window.COMMUNITY_CONFIG = {
  title: "社区",
  subtitle: "玩家动态、评测与社区活动汇聚于此。",
  feed: [],
  sections: [
    {
      title: "玩家动态",
      text: "展示好友游玩记录、愿望单变化、评分和近期热门讨论。",
    },
    {
      title: "评测广场",
      text: "后续可接入用户短评、Steam 评论摘要和标签情绪分析。",
    },
    {
      title: "小组与活动",
      text: "用于扩展游戏小组、联机招募、促销活动和社区任务。",
    },
  ],
  actions: [
    "发布动态",
    "浏览评测",
    "创建小组",
  ],
};

window.loadCommunityFeed = async function () {
  try {
    const res = await fetch("/api/community/feed?limit=50");
    const data = await res.json();
    window.COMMUNITY_CONFIG.feed = data.items || [];
  } catch (e) {
    window.COMMUNITY_CONFIG.feed = [];
  }
};

window.loadCommunityStats = async function () {
  try {
    const res = await fetch("/api/community/stats");
    return await res.json();
  } catch (e) {
    return null;
  }
};

window.communityFeedActionText = function (ev) {
  const gameName = ev.game_name || "未知游戏";
  switch (ev.event_type) {
    case "rating":
      return `评分了《${gameName}》 ⭐${ev.value || "?"}`;
    case "purchase":
      return `购买了《${gameName}》`;
    case "stay":
      return `深度浏览了《${gameName}》`;
    case "click":
      return `正在浏览《${gameName}》`;
    case "login":
      return "登录了社区";
    case "steam_library_sync":
      return "同步了 Steam 游戏库";
    default:
      return `与《${gameName}》互动`;
  }
};

window.communityFeedTimeAgo = function (ts) {
  const seconds = Math.floor((Date.now() - ts) / 1000);
  if (seconds < 60) return "刚刚";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return new Date(ts).toLocaleDateString("zh-CN");
};

window.communityCommentTimeAgo = function (ts) {
  return window.communityFeedTimeAgo(ts);
};
