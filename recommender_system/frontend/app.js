const API = "";
const SESSION_KEY = "steam_recommender_session";
const STEAM_KEY_STORAGE_KEY = "steam_recommender_steam_api_key";

Vue.createApp({
  data() {
    return {
      page: "login",
      username: "monkey",
      community: window.COMMUNITY_CONFIG || { title: "社区", subtitle: "", sections: [], actions: [] },
      aiAnalysis: window.AI_ANALYSIS_CONFIG || { navLabel: "AI分析", title: "AI分析", subtitle: "", cards: [] },
      user: { user_id: "", token: "", steam_id: "", auth_provider: "demo" },
      loginLoading: false,
      loginError: "",
      homeError: "",
      games: [],
      selectedGame: null,
      descriptionExpanded: false,
      steamLibrary: {
        steam_id: "",
        game_count: 0,
        matched_count: 0,
        total_playtime_hours: 0,
        items: [],
      },
      libraryTab: "home",
      steamSyncing: false,
      steamSyncError: "",
      steamApiKey: "",
      steamProfile: null,
      showProfileModal: false,
      profileLoading: false,
      profileError: "",
      showSteamKeyModal: false,
      steamKeyDraft: "",
      pendingSteamSync: false,
      recommendations: [],
      highScoreRecommendations: [],
      tags: [],
      total: 0,
      eventQueue: [],
      detailStartedAt: 0,
      hotTag: "",
      currentPage: 1,
      pageSize: 24,
      searchMode: false,
      showModal: false,
      filters: {
        q: "",
        tag: "",
        price: "",
        min_rating: 0,
        limit: 24,
        offset: 0,
      },
    };
  },
  mounted() {
    this.filters.limit = this.pageSize;
    this.loadSavedSession();
    this.consumeSteamCallback().catch((error) => {
      this.loginError = error.message || "Steam 登录回调处理失败";
      this.page = "login";
    });
    setInterval(this.flushEvents, 5000);
    window.addEventListener("beforeunload", () => {
      this.recordDetailStay();
      this.flushEvents();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && this.showModal) this.closeModal();
    });
  },
  computed: {
    totalPages() {
      return Math.max(1, Math.ceil(this.total / this.pageSize));
    },
    safeGames() {
      return Array.isArray(this.games) ? this.games : [];
    },
    safeRecommendations() {
      return Array.isArray(this.recommendations) ? this.recommendations : [];
    },
    safeSteamLibraryItems() {
      return Array.isArray(this.steamLibrary?.items) ? this.steamLibrary.items : [];
    },
    profileDisplayName() {
      return this.steamProfile?.personaname || this.user.user_id || "MONKEY";
    },
    personalRecommendations() {
      const synced = this.safeSteamLibraryItems.filter((game) => game.matched_local_data).slice(0, 12);
      if (synced.length) return synced;
      return this.safeRecommendations.length ? this.safeRecommendations : this.highScoreRecommendations;
    },
    steamSyncMessage() {
      if (this.steamSyncError) return this.steamSyncError;
      if (!this.safeSteamLibraryItems.length) return "登录 Steam 后可同步你的游戏库、总游玩时长和每款游戏的时长。";
      return `已同步 ${this.steamLibrary.game_count} 款游戏，其中 ${this.steamLibrary.matched_count} 款匹配到本地爬取详情。`;
    },
    discountGames() {
      const discounted = this.safeGames.filter((game) => Number(game.price?.discount_percent || 0) > 0);
      return (discounted.length ? discounted : this.safeGames).slice(0, 10);
    },
    marqueeDiscountGames() {
      return [...this.discountGames, ...this.discountGames];
    },
    // hotRanking computed 已随"热门游戏排行"板块移除而注释
    // hotRanking() {
    //   const source = this.hotTag
    //     ? this.highScoreRecommendations.concat(this.safeGames).filter((game) => game.tags?.includes(this.hotTag))
    //     : this.highScoreRecommendations.concat(this.safeGames);
    //   const byId = new Map();
    //   source.forEach((game) => byId.set(game.appid, game));
    //   return [...byId.values()]
    //     .sort((left, right) => {
    //       const leftScore = Number(left.rating?.total_reviews || 0) * (Number(left.rating?.positive_percent || 0) / 100);
    //       const rightScore = Number(right.rating?.total_reviews || 0) * (Number(right.rating?.positive_percent || 0) / 100);
    //       return rightScore - leftScore;
    //     })
    //     .slice(0, 5);
    // },
    descriptionText() {
      if (!this.selectedGame) return "";
      return this.selectedGame.detailed_description || this.selectedGame.short_description || "暂无简介。";
    },
    isDescriptionLong() {
      return this.descriptionText.length > 260;
    },
    navActive() {
      if (this.page === "library") return "library";
      if (this.page === "community") return "community";
      if (this.page === "ai-analysis") return "ai-analysis";
      if (this.page === "home" || this.page === "detail") return "store";
      return "";
    },
  },
  methods: {
    loadSavedSession() {
      try {
        this.steamApiKey = localStorage.getItem(STEAM_KEY_STORAGE_KEY) || "";
        this.steamKeyDraft = this.steamApiKey;
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw) return;
        const saved = JSON.parse(raw);
        this.user = this.normalizeUser(saved.user);
        this.steamApiKey = this.steamApiKey || saved.steamApiKey || "";
        this.steamKeyDraft = this.steamApiKey;
        if (saved.steamLibrary?.items) this.steamLibrary = saved.steamLibrary;
        if (saved.steamProfile) this.steamProfile = saved.steamProfile;
        if (saved.libraryTab) this.libraryTab = saved.libraryTab;
        if (this.user.token) {
          this.page = saved.page === "library" ? "library" : "home";
          this.loadInitialHome();
        }
      } catch (error) {
        this.clearSavedSession();
      }
    },
    saveSession() {
      if (this.steamApiKey?.trim()) {
        localStorage.setItem(STEAM_KEY_STORAGE_KEY, this.steamApiKey.trim());
      }
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        user: this.user,
        steamApiKey: this.steamApiKey,
        steamLibrary: this.steamLibrary,
        steamProfile: this.steamProfile,
        libraryTab: this.libraryTab,
        page: this.page,
      }));
    },
    clearSavedSession() {
      localStorage.removeItem(SESSION_KEY);
    },
    logout() {
      this.recordDetailStay();
      this.clearSavedSession();
      this.user = { user_id: "", token: "", steam_id: "", auth_provider: "demo" };
      this.steamLibrary = { steam_id: "", game_count: 0, matched_count: 0, total_playtime_hours: 0, items: [] };
      this.libraryTab = "home";
      this.steamProfile = null;
      this.showProfileModal = false;
      this.profileError = "";
      this.recommendations = [];
      this.eventQueue = [];
      this.showSteamKeyModal = false;
      this.pendingSteamSync = false;
      this.page = "login";
    },
    normalizeUser(rawUser) {
      return {
        user_id: rawUser?.user_id || "guest",
        token: rawUser?.token || "",
        steam_id: rawUser?.steam_id || "",
        auth_provider: rawUser?.auth_provider || "demo",
      };
    },
    async consumeSteamCallback() {
      const params = new URLSearchParams(window.location.search);
      const steamId = params.get("steam_id");
      const token = params.get("token");
      if (!steamId || !token) return;
      this.user = this.normalizeUser({
        user_id: `steam_${steamId}`,
        token,
        steam_id: steamId,
        auth_provider: params.get("auth_provider") || "steam",
      });
      window.history.replaceState({}, document.title, window.location.pathname);
      await this.loadInitialHome();
      this.page = "home";
      this.saveSession();
      await this.syncSteamLibraryAfterSteamLogin();
    },
    async syncSteamLibraryAfterSteamLogin() {
      if (this.steamApiKey?.trim()) {
        await this.syncSteamLibrary();
        return;
      }
      this.pendingSteamSync = true;
      this.steamKeyDraft = "";
      this.showSteamKeyModal = true;
      this.steamSyncError = "首次同步 Steam 游戏库需要输入 Steam Web API Key。";
    },
    async submitSteamApiKey() {
      const value = this.steamKeyDraft.trim();
      if (!value) {
        this.steamSyncError = "请输入 Steam Web API Key 后再同步。";
        return;
      }
      this.steamApiKey = value;
      this.showSteamKeyModal = false;
      this.saveSession();
      if (this.pendingSteamSync || this.user.auth_provider === "steam") {
        this.pendingSteamSync = false;
        await this.syncSteamLibrary();
      }
    },
    cancelSteamKeyModal() {
      this.pendingSteamSync = false;
      this.showSteamKeyModal = false;
    },
    async openSteamProfile() {
      this.showProfileModal = true;
      this.profileError = "";
      if (this.steamProfile) return;
      if (this.user.auth_provider !== "steam") {
        this.profileError = "请先使用 Steam 账号登录后查看个人资料。";
        return;
      }
      this.profileLoading = true;
      try {
        const res = await fetch(`${API}/api/steam/profile`, {
          method: "POST",
          headers: this.authHeaders(),
          body: JSON.stringify({ api_key: this.steamApiKey }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "Steam 个人资料加载失败");
        this.steamProfile = data;
        this.saveSession();
      } catch (error) {
        this.profileError = error.message || "Steam 个人资料加载失败";
      } finally {
        this.profileLoading = false;
      }
    },
    closeSteamProfile() {
      this.showProfileModal = false;
    },
    profileStateText(state) {
      const labels = ["离线", "在线", "忙碌", "离开", "打盹", "想交易", "想玩游戏"];
      return labels[Number(state) || 0] || "未知";
    },
    visibilityText(value) {
      const numeric = Number(value || 0);
      if (numeric === 3) return "公开";
      if (numeric === 1) return "私密";
      return "未知";
    },
    formatSteamTime(timestamp) {
      if (!timestamp) return "未知";
      const date = new Date(Number(timestamp) * 1000);
      if (Number.isNaN(date.getTime())) return "未知";
      return date.toLocaleString("zh-CN", { hour12: false });
    },
    async login() {
      this.loginLoading = true;
      this.loginError = "";
      try {
        const res = await fetch(`${API}/api/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username: this.username || "guest" }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || "演示登录失败");
        this.user = this.normalizeUser(data);
        await this.loadInitialHome();
        this.page = "home";
        this.saveSession();
        this.trackEvent("login", 0, { username: this.username });
      } catch (error) {
        this.loginError = `${error.message || "演示登录失败"}。请确认从 http://127.0.0.1:9000/ 打开页面，并且 FastAPI 后端正在运行。`;
        this.page = "login";
      } finally {
        this.loginLoading = false;
      }
    },
    async loadInitialHome() {
      this.homeError = "";
      await this.loadGames(true);
      const results = await Promise.allSettled([
        this.loadTags(),
        this.loadHighScoreRecommendations(),
        this.loadRecommendations(),
      ]);
      const failed = results.filter((result) => result.status === "rejected");
      if (failed.length) {
        this.homeError = "部分推荐数据加载失败，但游戏大厅可以继续浏览。请刷新或稍后重试。";
      }
    },
    async loadTags() {
      const res = await fetch(`${API}/api/tags`);
      const data = await res.json();
      this.tags = data.items.slice(0, 120);
    },
    async loadGames(reset = false) {
      if (reset) {
        this.currentPage = 1;
        this.filters.offset = 0;
      }
      this.filters.limit = this.pageSize;
      const params = new URLSearchParams();
      Object.entries(this.filters).forEach(([key, value]) => {
        if (value !== "" && value !== null && value !== undefined) params.set(key, value);
      });
      const res = await fetch(`${API}/api/games?${params.toString()}`);
      const data = await res.json();
      this.total = data.total;
      this.games = data.items;
    },
    async performSearch() {
      const keyword = this.filters.q.trim();
      if (keyword) {
        this.searchMode = true;
      } else {
        this.searchMode = false;
        this.filters.q = "";
      }
      await this.loadGames(true);
      if (this.searchMode) {
        this.$nextTick(() => {
          window.scrollTo({ top: document.querySelector("#games")?.offsetTop || 0, behavior: "smooth" });
        });
      }
    },
    async loadHighScoreRecommendations() {
      const res = await fetch(`${API}/api/games?min_rating=90&limit=40&offset=0`);
      const data = await res.json();
      this.highScoreRecommendations = data.items;
    },
    async loadRecommendations(appid = null) {
      if (!this.user.user_id) return;
      const params = new URLSearchParams({ user_id: this.user.user_id, limit: 15 });
      if (appid) params.set("appid", appid);
      const res = await fetch(`${API}/api/recommendations?${params.toString()}`);
      const data = await res.json();
      this.recommendations = data.items;
    },
    async syncSteamLibrary() {
      if (this.user.auth_provider !== "steam") {
        this.steamSyncError = "请先使用 Steam 账号登录后再同步游戏库。";
        return;
      }
      this.steamSyncing = true;
      this.steamSyncError = "";
      this.saveSession();
      try {
        const res = await fetch(`${API}/api/steam/library/sync`, {
          method: "POST",
          headers: this.authHeaders(),
          body: JSON.stringify({ api_key: this.steamApiKey }),
        });
        const data = await res.json();
        if (!res.ok) {
          const detail = data.detail || "Steam 游戏库同步失败";
          if (String(detail).includes("Steam Web API Key") || String(detail).includes("STEAM_WEB_API_KEY")) {
            throw new Error("请输入 Steam Web API Key 后再同步，或在后端设置 STEAM_WEB_API_KEY。");
          }
          throw new Error(detail);
        }
        this.steamLibrary = data;
        this.libraryTab = "home";
        this.saveSession();
        this.trackEvent("steam_library_sync", 0, {
          game_count: data.game_count,
          matched_count: data.matched_count,
          total_playtime_hours: data.total_playtime_hours,
        });
        await this.loadRecommendations();
      } catch (error) {
        this.steamSyncError = error.message || "Steam 游戏库同步失败";
      } finally {
        this.steamSyncing = false;
      }
    },
    async nextPage() {
      if (this.currentPage >= this.totalPages) return;
      this.currentPage += 1;
      this.filters.offset = (this.currentPage - 1) * this.pageSize;
      await this.loadGames(false);
      window.scrollTo({ top: document.querySelector("#games")?.offsetTop || 0, behavior: "smooth" });
    },
    async previousPage() {
      if (this.currentPage <= 1) return;
      this.currentPage -= 1;
      this.filters.offset = (this.currentPage - 1) * this.pageSize;
      await this.loadGames(false);
      window.scrollTo({ top: document.querySelector("#games")?.offsetTop || 0, behavior: "smooth" });
    },
    async openDetail(game) {
      this.recordDetailStay();
      const res = await fetch(`${API}/api/games/${game.appid}`);
      this.selectedGame = await res.json();
      this.descriptionExpanded = false;
      this.detailStartedAt = Date.now();
      this.showModal = true;
      document.body.classList.add("modal-open");
      this.trackEvent("click", game.appid, { source: "card-detail" });
      await this.loadRecommendations(game.appid);
    },
    closeModal() {
      this.showModal = false;
      document.body.classList.remove("modal-open");
      this.recordDetailStay();
    },
    selectGame(game) {
      return this.openDetail(game);
    },
    async goHome() {
      this.recordDetailStay();
      this.page = "home";
      this.searchMode = false;
      this.filters.q = "";
      await this.flushEvents();
      await this.loadRecommendations();
      await this.loadGames(false);
      const savedPosition = sessionStorage.getItem("homeScrollPosition");
      if (savedPosition) {
        this.$nextTick(() => {
          window.scrollTo({ top: parseInt(savedPosition), behavior: "instant" });
          sessionStorage.removeItem("homeScrollPosition");
        });
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    async openLibrary() {
      this.recordDetailStay();
      this.page = "library";
      this.libraryTab = "home";
      this.saveSession();
      if (this.user.auth_provider !== "steam") {
        this.steamSyncError = "库同步需要先使用 Steam 账号登录。";
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      await this.flushEvents();
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    setLibraryTab(tab) {
      this.libraryTab = tab === "data" ? "data" : "home";
      this.saveSession();
    },
    async goCommunity() {
      this.recordDetailStay();
      this.page = "community";
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    goAiAnalysis() {
      this.recordDetailStay();
      this.page = "ai-analysis";
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    rateGame(game, rating) {
      this.trackEvent("rating", game.appid, { rating }, rating);
      this.loadRecommendations();
    },
    async purchaseGame(game) {
      this.trackEvent("purchase", game.appid, { price: this.priceText(game) });
      await fetch(`${API}/api/purchase`, {
        method: "POST",
        headers: this.authHeaders(),
        body: JSON.stringify({ user_id: this.user.user_id, appid: game.appid }),
      });
      this.loadRecommendations();
    },
    toggleDescription() {
      this.descriptionExpanded = !this.descriptionExpanded;
    },
    recordDetailStay() {
      if (!this.selectedGame || !this.detailStartedAt) return;
      const stayMs = Date.now() - this.detailStartedAt;
      if (stayMs > 800) {
        this.trackEvent("stay", this.selectedGame.appid, { page: "detail" }, null, stayMs);
      }
      this.detailStartedAt = 0;
    },
    trackEvent(eventType, appid, payload = {}, value = null, stayMs = null) {
      if (!this.user.user_id) return;
      this.eventQueue.push({
        user_id: this.user.user_id,
        appid,
        event_type: eventType,
        value,
        stay_ms: stayMs,
        payload,
      });
      if (this.eventQueue.length >= 10) this.flushEvents();
    },
    async flushEvents() {
      if (!this.eventQueue.length || !this.user.token) return;
      const batch = this.eventQueue.splice(0, this.eventQueue.length);
      try {
        await fetch(`${API}/api/events`, {
          method: "POST",
          headers: this.authHeaders(),
          body: JSON.stringify({ batch }),
        });
      } catch (error) {
        this.eventQueue.unshift(...batch);
      }
    },
    authHeaders() {
      return {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.user.token}`,
      };
    },
    priceText(game) {
      if (game.price?.is_free) return "免费";
      return game.price?.final_formatted || "暂无价格";
    },
    ratingText(game) {
      const percent = game.rating?.positive_percent;
      return percent ? `${game.rating.summary} (${percent}%)` : game.rating?.summary || "暂无评分";
    },
    libraryTwoWeekHours(game) {
      const minutes = Number(game.playtime_2weeks || 0);
      const hours = Number(game.playtime_2weeks_hours ?? minutes / 60);
      return Number.isFinite(hours) ? Math.round(hours * 10) / 10 : 0;
    },
    libraryAchievementText(game) {
      const total = game.achievements_total;
      const unlocked = game.achievements_unlocked;
      if (total === null || total === undefined || Number(total) <= 0) return "-- / --";
      return `${Number(unlocked || 0)} / ${Number(total)}`;
    },
    libraryInstallText(game) {
      return game.installed ? "已安装" : "安装";
    },
    libraryPlaytimeBarStyle(game) {
      const totalHours = Math.max(Number(game.playtime_hours || 0), 1);
      const ratio = Math.min(totalHours / 240, 0.96);
      return { width: `${Math.max(12, Math.min(96, ratio * 100))}%` };
    },
    assetUrl(path) {
      if (!path) return "";
      if (/^https?:\/\//.test(path)) return path;
      return `/${String(path).replace(/^\/+/, "")}`;
    },
    formatReviewDate(timestamp) {
      if (!timestamp) return "时间未知";
      const raw = Number(timestamp);
      const date = new Date(raw > 100000000000 ? raw : raw * 1000);
      if (Number.isNaN(date.getTime())) return "时间未知";
      return date.toLocaleDateString("zh-CN");
    },
  },
}).mount("#app");
