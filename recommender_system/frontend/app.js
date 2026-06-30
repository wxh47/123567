const API = "";
const SESSION_KEY = "steam_recommender_session";
const STEAM_KEY_STORAGE_KEY = "steam_recommender_steam_api_key";

Vue.createApp({
  data() {
    return {
      page: "login",
      username: "monkey",
      community: window.COMMUNITY_CONFIG || { title: "社区", subtitle: "", sections: [], actions: [] },
      communityFeed: [],
      communityStats: null,
      communityExpandedComments: {},
      communityComments: {},
      communityCommentText: {},
      aiAnalysis: window.AI_ANALYSIS_CONFIG || { navLabel: "AI分析", title: "AI分析", subtitle: "", cards: [] },
      preferredCollapsed: false,
      preferredPage: 1,
      preferredPageSize: 8,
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
      steamSyncSuccess: "",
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
      fullBrowseMode: false,
      currentSort: { field: null, direction: 'desc' },
      marqueeGames: [],
      allGamesCache: [],
      fullCurrentPage: 1,
      fullPageSize: 20,
      fullBrowseLoading: false,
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
      if (this.fullBrowseMode) {
        return Math.max(1, Math.ceil(this.sortedFullGames.length / this.fullPageSize));
      }
      return Math.max(1, Math.ceil(this.total / this.pageSize));
    },
    safeGames() {
      return Array.isArray(this.games) ? this.games : [];
    },
    // 全库模式：对全量缓存做排序（一次性排完 1000 条）
    // 全库模式数据流水线：过滤 → 排序（与后端 /api/games 逻辑一致）
    sortedFullGames() {
      let games = [...this.allGamesCache];

      // ── 第一步：多条件过滤（做减法）──
      const q = (this.filters.q || '').toLowerCase().trim();
      if (q) {
        games = games.filter(g =>
          (g.name && String(g.name).toLowerCase().includes(q)) ||
          (g.short_description && String(g.short_description).toLowerCase().includes(q))
        );
      }
      if (this.filters.tag) {
        games = games.filter(g => {
          const tags = g.tags;
          if (Array.isArray(tags)) return tags.includes(this.filters.tag);
          if (typeof tags === 'string') return tags.includes(this.filters.tag);
          return false;
        });
      }
      if (this.filters.price === 'free') {
        games = games.filter(g => g.price?.is_free);
      } else if (this.filters.price === 'paid') {
        games = games.filter(g => !g.price?.is_free);
      } else if (this.filters.price === 'discount') {
        games = games.filter(g => parseInt(g.price?.discount_percent || 0) > 0);
      }
      if (this.filters.min_rating) {
        games = games.filter(g =>
          parseInt(g.rating?.positive_percent || 0) >= this.filters.min_rating
        );
      }

      // ── 第二步：排序（排座位）──
      if (this.currentSort.field) {
        const { field, direction } = this.currentSort;
        games.sort((a, b) => {
          let valA, valB;
          if (field === 'rating') {
            valA = parseFloat(a.rating?.positive_percent) || 0;
            valB = parseFloat(b.rating?.positive_percent) || 0;
          } else if (field === 'price') {
            valA = a.price?.is_free ? 0 : (parseFloat(a.price?.final) || 0);
            valB = b.price?.is_free ? 0 : (parseFloat(b.price?.final) || 0);
          } else if (field === 'date') {
            valA = this.parseSteamDate(a.release_date);
            valB = this.parseSteamDate(b.release_date);
          }
          return direction === 'asc' ? valA - valB : valB - valA;
        });
      }

      return games;
    },
    displayGames() {
      // 全库模式：从排好序的全量缓存中切片（全局排序 → 最后才分页）
      if (this.fullBrowseMode) {
        const start = (this.fullCurrentPage - 1) * this.fullPageSize;
        return this.sortedFullGames.slice(start, start + this.fullPageSize);
      }
      // 主页：严格限制 6 行（3 列 × 6 = 18 个）
      let games = [...this.safeGames];
      if (!this.searchMode) return games.slice(0, 18);
      return games;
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
      if (this.steamSyncSuccess) return this.steamSyncSuccess;
      if (!this.safeSteamLibraryItems.length) return "登录 Steam 后可同步你的游戏库、总游玩时长和每款游戏的时长。";
      return `已同步 ${this.steamLibrary.game_count} 款游戏，其中 ${this.steamLibrary.matched_count} 款匹配到本地爬取详情。`;
    },
    // 跑马灯独立数据：只初始化一次，不受筛选/排序影响
    marqueeDiscountGames() {
      if (!this.marqueeGames.length) return [];
      return [...this.marqueeGames, ...this.marqueeGames];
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
    myRecommendations() {
      if (!this.aiAnalysis?.recommendedGames?.length) return [];
      const dismissed = this.getDismissedGames();
      return this.aiAnalysis.recommendedGames.filter(g => !dismissed.has(String(g.appid)));
    },
    visiblePreferredGames() {
      if (!this.aiAnalysis?.preferredGames?.length) return [];
      const dismissed = this.getDismissedPreferred();
      const all = this.aiAnalysis.preferredGames.filter(g => !dismissed.has(String(g.appid)));
      const start = (this.preferredPage - 1) * this.preferredPageSize;
      return all.slice(start, start + this.preferredPageSize);
    },
    filteredPreferredCount() {
      if (!this.aiAnalysis?.preferredGames?.length) return 0;
      const dismissed = this.getDismissedPreferred();
      return this.aiAnalysis.preferredGames.filter(g => !dismissed.has(String(g.appid))).length;
    },
    preferredTotalPages() {
      return Math.max(1, Math.ceil(this.filteredPreferredCount / this.preferredPageSize));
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
        if (saved.steamSyncSuccess) this.steamSyncSuccess = saved.steamSyncSuccess;
        if (this.user.token) {
          this.page = saved.page === "library" ? "library" : "home";
          this.loadInitialHome();
          if (this.page === "library") {
            setTimeout(() => this.promptSteamKeyForLibraryEntry(), 0);
          }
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
        steamSyncSuccess: this.steamSyncSuccess,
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
      this.steamSyncSuccess = "";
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
    },
    ensureSteamKeyForLibrary() {
      if (this.steamApiKey?.trim()) return true;
      this.pendingSteamSync = true;
      this.steamKeyDraft = "";
      this.showSteamKeyModal = true;
      this.steamSyncError = "首次同步 Steam 游戏库需要输入 Steam Web API Key。";
      return false;
    },
    promptSteamKeyForLibraryEntry() {
      if (this.page !== "library" || this.user.auth_provider !== "steam") return;
      if (this.safeSteamLibraryItems.length) return;
      this.pendingSteamSync = true;
      this.steamKeyDraft = this.steamApiKey?.trim() || "";
      this.showSteamKeyModal = true;
      this.steamSyncError = "请填写 Steam Web API Key 后同步你的游戏库。";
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
      this.loadMarqueeGames(); // 跑马灯独立加载，不 await 不阻塞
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
    async loadMarqueeGames() {
      try {
        const res = await fetch(`${API}/api/games?price=discount&limit=15&offset=0`);
        const data = await res.json();
        if (data.items?.length) {
          this.marqueeGames = data.items;
        } else {
          const fallback = await fetch(`${API}/api/games?limit=15&offset=0`);
          const fallData = await fallback.json();
          this.marqueeGames = fallData.items || [];
        }
      } catch (e) {
        // 跑马灯加载失败不阻塞页面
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
      // 全库模式：排序/过滤由 sortedFullGames 自动响应，这里只复位页码
      if (this.fullBrowseMode) {
        if (reset) this.fullCurrentPage = 1;
        this.scrollToGames();
        return;
      }
      // 有筛选条件但未进入全库模式 → 自动进入（跑马灯不受影响）
      const hasFilter = this.filters.q || this.filters.tag || this.filters.price || this.filters.min_rating;
      if (hasFilter && !this.searchMode) {
        this.enterFullBrowse();
        return;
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
      // 全库模式：过滤走客户端流水线，不发起 API 请求
      if (this.fullBrowseMode) {
        this.fullCurrentPage = 1;
        this.scrollToGames();
        return;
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
      if (!this.ensureSteamKeyForLibrary()) return;
      this.steamSyncing = true;
      this.steamSyncError = "";
      this.steamSyncSuccess = "";
      this.saveSession();
      const syncTimeoutMessage = "Steam 游戏库同步超时，请检查网络或 Steam API Key 后重试。";
      const controller = new AbortController();
      const syncTimeout = setTimeout(() => controller.abort(), 12000);
      try {
        const res = await fetch(`${API}/api/steam/library/sync`, {
          method: "POST",
          headers: this.authHeaders(),
          signal: controller.signal,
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
        this.steamSyncSuccess = `同步完成：已同步 ${data.game_count} 款游戏，${data.matched_count} 款匹配本地详情。`;
        this.saveSession();
        this.trackEvent("steam_library_sync", 0, {
          game_count: data.game_count,
          matched_count: data.matched_count,
          total_playtime_hours: data.total_playtime_hours,
        });
        await this.loadRecommendations();
      } catch (error) {
        const message = error.name === "AbortError" ? syncTimeoutMessage : error.message || "Steam 游戏库同步失败";
        this.handleSteamSyncFailure(message);
      } finally {
        clearTimeout(syncTimeout);
        this.steamSyncing = false;
      }
    },
    async nextPage() {
      if (this.fullBrowseMode) {
        if (this.fullCurrentPage >= this.totalPages) return;
        this.fullCurrentPage++;
        this.scrollToGames();
        return;
      }
      if (this.currentPage >= this.totalPages) return;
      this.currentPage += 1;
      this.filters.offset = (this.currentPage - 1) * this.pageSize;
      await this.loadGames(false);
      this.scrollToGames();
    },
    async previousPage() {
      if (this.fullBrowseMode) {
        if (this.fullCurrentPage <= 1) return;
        this.fullCurrentPage--;
        this.scrollToGames();
        return;
      }
      if (this.currentPage <= 1) return;
      this.currentPage -= 1;
      this.filters.offset = (this.currentPage - 1) * this.pageSize;
      await this.loadGames(false);
      this.scrollToGames();
    },
    scrollToGames() {
      this.$nextTick(() => {
        const el = document.querySelector("#games");
        window.scrollTo({ top: el ? el.offsetTop : 0, behavior: "smooth" });
      });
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
    enterFullBrowse() {
      this.recordDetailStay();
      this.fullBrowseMode = true;
      this.currentSort = { field: null, direction: 'desc' };
      this.fullCurrentPage = 1;
      this.loadAllGamesForBrowse();
    },
    async loadAllGamesForBrowse() {
      this.fullBrowseLoading = true;
      try {
        const limit = 100;
        let allItems = [];
        let offset = 0;
        let total = 0;

        // 首次请求获取 total
        const firstParams = new URLSearchParams({ limit: String(limit), offset: String(offset) });
        const firstRes = await fetch(`${API}/api/games?${firstParams.toString()}`);
        const firstData = await firstRes.json();
        allItems.push(...firstData.items);
        total = firstData.total;
        offset += limit;

        // 逐页拉取剩余数据
        while (offset < total) {
          const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
          const res = await fetch(`${API}/api/games?${params.toString()}`);
          const data = await res.json();
          allItems.push(...data.items);
          offset += limit;
        }

        this.allGamesCache = allItems;
      } catch (error) {
        this.homeError = "全库数据加载失败，请稍后重试。";
      } finally {
        this.fullBrowseLoading = false;
        this.$nextTick(() => {
          window.scrollTo({ top: 0, behavior: "smooth" });
        });
      }
    },
    toggleSort(field) {
      if (this.currentSort.field === field) {
        this.currentSort.direction = this.currentSort.direction === 'desc' ? 'asc' : 'desc';
      } else {
        this.currentSort.field = field;
        this.currentSort.direction = 'desc';
      }
      // 排序后回到第 1 页
      if (this.fullBrowseMode) {
        this.fullCurrentPage = 1;
      }
    },
    // 解析 Steam 中文日期（无视空格/汉字），如 "2017 年 9 月 15 日" → 时间戳
    parseSteamDate(dateStr) {
      if (!dateStr) return 0;
      const parts = String(dateStr).match(/\d+/g);
      if (parts && parts.length >= 3) {
        const year = parts[0];
        const month = parts[1].padStart(2, '0');
        const day = parts[2].padStart(2, '0');
        const ts = new Date(`${year}-${month}-${day}T00:00:00`).getTime();
        return Number.isNaN(ts) ? 0 : ts;
      }
      return 0;
    },
    async goHome() {
      this.recordDetailStay();
      this.page = "home";
      this.searchMode = false;
      this.fullBrowseMode = false;
      this.currentSort = { field: null, direction: 'desc' };
      this.filters.q = "";
      await this.flushEvents();
      await this.loadRecommendations();
      await this.loadGames(true);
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
      this.promptSteamKeyForLibraryEntry();
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    setLibraryTab(tab) {
      this.libraryTab = tab === "data" ? "data" : "home";
      this.saveSession();
    },
    async goCommunity() {
      this.recordDetailStay();
      this.page = "community";
      this.communityFeed = [];
      this.communityStats = null;
      this.communityExpandedComments = {};
      this.communityComments = {};
      this.communityCommentText = {};
      window.loadCommunityFeed().then(() => {
        this.communityFeed = window.COMMUNITY_CONFIG.feed;
      });
      window.loadCommunityStats().then(stats => {
        if (stats) this.communityStats = stats;
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    communityFeedActionText(ev) {
      return window.communityFeedActionText(ev);
    },
    communityFeedTimeAgo(ts) {
      return window.communityFeedTimeAgo(ts);
    },
    // ── 点赞 ──
    async toggleCommunityLike(ev) {
      const uid = this.user.user_id || "guest";
      try {
        const res = await fetch(`/api/community/like?event_ts=${ev.ts}&user_id=${encodeURIComponent(uid)}`, { method: "POST" });
        const data = await res.json();
        ev.likes = data.count;
        ev._liked = data.liked;
        this.communityFeed = [...this.communityFeed];
      } catch (e) { /* ignore */ }
    },
    // ── 展开/收起评论 ──
    async toggleComments(ev) {
      const key = String(ev.ts);
      if (this.communityExpandedComments[key]) {
        this.communityExpandedComments[key] = false;
      } else {
        this.communityExpandedComments[key] = true;
        if (!this.communityComments[key]) {
          try {
            const res = await fetch(`/api/community/comments?event_ts=${ev.ts}`);
            const data = await res.json();
            this.communityComments[key] = data.items || [];
          } catch (e) {
            this.communityComments[key] = [];
          }
        }
      }
      this.communityExpandedComments = { ...this.communityExpandedComments };
    },
    async submitComment(ev) {
      const key = String(ev.ts);
      const text = (this.communityCommentText[key] || "").trim();
      if (!text) return;
      const uid = this.user.user_id || "guest";
      try {
        const res = await fetch(`/api/community/comment?event_ts=${ev.ts}&user_id=${encodeURIComponent(uid)}&text=${encodeURIComponent(text)}`, { method: "POST" });
        const comment = await res.json();
        if (!this.communityComments[key]) this.communityComments[key] = [];
        this.communityComments[key].push(comment);
        this.communityComments = { ...this.communityComments };
        ev.comments_count = (ev.comments_count || 0) + 1;
        this.communityCommentText[key] = "";
      } catch (e) { /* ignore */ }
    },
    communityCommentTimeAgo(ts) {
      return window.communityCommentTimeAgo(ts);
    },
    goAiAnalysis() {
      this.recordDetailStay();
      this.page = "ai-analysis";
      window.loadAiAnalysisData(this.user.user_id || "guest").then(data => {
        if (data) Object.assign(this.aiAnalysis, data);
      });
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    openAnalysisGame(game) {
      this.openDetail(game);
    },
    getDismissedGames() {
      try {
        const raw = localStorage.getItem("steam_analysis_dismissed");
        return new Set(raw ? JSON.parse(raw) : []);
      } catch { return new Set(); }
    },
    saveDismissedGames(set) {
      localStorage.setItem("steam_analysis_dismissed", JSON.stringify([...set]));
    },
    dismissRecommendation(game) {
      const dismissed = this.getDismissedGames();
      dismissed.add(String(game.appid));
      this.saveDismissedGames(dismissed);
      this.aiAnalysis.recommendedGames = [...this.aiAnalysis.recommendedGames];
    },
    getDismissedPreferred() {
      try {
        const raw = localStorage.getItem("steam_analysis_dismissed_preferred");
        return new Set(raw ? JSON.parse(raw) : []);
      } catch { return new Set(); }
    },
    saveDismissedPreferred(set) {
      localStorage.setItem("steam_analysis_dismissed_preferred", JSON.stringify([...set]));
    },
    dismissPreferred(game) {
      const dismissed = this.getDismissedPreferred();
      dismissed.add(String(game.appid));
      this.saveDismissedPreferred(dismissed);
      this.preferredPage = 1;
      this.refreshAnalysisData();
    },
    resetPreferredGames() {
      if (!confirm("确定要重置所有偏好吗？这将清除你的所有交互数据并重新开始。")) return;
      // 清除后端事件数据
      fetch(`/api/analysis/reset?user_id=${encodeURIComponent(this.user.user_id || "guest")}`, { method: "POST", signal: AbortSignal.timeout(5000) })
        .catch(() => {});
      // 清除前端 localStorage
      this.saveDismissedPreferred(new Set());
      this.saveDismissedGames(new Set());
      localStorage.removeItem("steam_analysis_dismissed");
      localStorage.removeItem("steam_analysis_dismissed_preferred");
      // 刷新全部数据
      this.refreshAnalysisData();
    },
    togglePreferredCollapse() {
      this.preferredCollapsed = !this.preferredCollapsed;
    },
    preferredPrevPage() {
      if (this.preferredPage > 1) this.preferredPage--;
    },
    preferredNextPage() {
      if (this.preferredPage < this.preferredTotalPages) this.preferredPage++;
    },
    refreshAnalysisData() {
      window.loadAiAnalysisData(this.user.user_id || "guest").then(data => {
        if (data) Object.assign(this.aiAnalysis, data);
      });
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
    handleSteamSyncFailure(message) {
      this.steamSyncError = message;
      const shouldRequestKeyAgain = [
        "Steam Web API Key",
        "STEAM_WEB_API_KEY",
        "Steam refused",
        "Could not reach Steam library API",
      ].some((marker) => String(message).includes(marker));
      if (!shouldRequestKeyAgain) return;
      localStorage.removeItem(STEAM_KEY_STORAGE_KEY);
      this.steamApiKey = "";
      this.steamKeyDraft = "";
      this.pendingSteamSync = true;
      this.showSteamKeyModal = true;
      this.saveSession();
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
