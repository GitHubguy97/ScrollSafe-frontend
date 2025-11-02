(() => {
  const CACHE_DEBOUNCE_MS = 2000;

  function createPipeline({ adapters }) {
    const badge = window.ScrollSafe.badge;
    const api = window.ScrollSafe.api;
    const storage = window.ScrollSafe.storage;

    const state = {
      currentVideoId: null,
      analysisTimeout: null,
      pendingController: null,
      lastProcessedVideoId: null,
      activeDeepScans: new Set()
    };

    function resetDebouncers() {
      if (state.analysisTimeout) {
        clearTimeout(state.analysisTimeout);
        state.analysisTimeout = null;
      }
      if (state.pendingController) {
        try { state.pendingController.abort(); } catch (_) {}
        state.pendingController = null;
      }
    }

    async function persistResult(videoId, title, channel, result, { force = false } = {}) {
      if (!force && state.lastProcessedVideoId === videoId) {
        console.log('[ScrollSafe] Skipping duplicate save for video', videoId);
        return;
      }

      if (!force) {
        state.lastProcessedVideoId = videoId;
      }

      await storage.updateSessionHistory({ videoId, title, channel, result, force });
    }

    async function handleCacheMiss(videoId, badgeNode, title, channel) {
      state.analysisTimeout = setTimeout(async () => {
        state.analysisTimeout = null;
        if (state.currentVideoId !== videoId) {
          console.log('[ScrollSafe] User moved on, skipping API fetch for', videoId);
          return;
        }
        await fetchHeuristicResult(videoId, badgeNode, title, channel);
      }, CACHE_DEBOUNCE_MS);
    }

    async function fetchHeuristicResult(videoId, badgeNode, title, channel) {
      const controller = new AbortController();
      state.pendingController = controller;
      try {
        console.log('[ScrollSafe] Fetching heuristics for', videoId);
        const result = await api.analyze(videoId, { signal: controller.signal });
        if (!result) return;
        if (state.currentVideoId === videoId) {
          badge.showResult(badgeNode, result);
          await storage.cacheVideoResult(videoId, result);
          await persistResult(videoId, title, channel, result, { force: false });
        } else {
          console.log('[ScrollSafe] Result ready but user moved on', videoId);
        }
      } catch (error) {
        if (error.name === 'AbortError') {
          console.log('[ScrollSafe] Heuristics request aborted for', videoId);
        } else {
          console.error('[ScrollSafe] Heuristics request failed for', videoId, error);
          if (state.currentVideoId === videoId) {
            badge.showUnknown(badgeNode, 'API error - check backend connection');
          }
        }
      } finally {
        state.pendingController = null;
      }
    }

    async function runPipeline(candidate) {
      const { videoId, title, channel, badgeNode } = candidate;

      resetDebouncers();
      state.currentVideoId = videoId;

      const cacheResult = await api.checkCache(videoId);
      if (cacheResult) {
        console.log('[ScrollSafe] DS cache hit:', cacheResult.result);
        badge.showResult(badgeNode, cacheResult);
        await storage.cacheVideoResult(videoId, cacheResult);
        await persistResult(videoId, title, channel, cacheResult, { force: false });
        return;
      }

      const localResult = await storage.getCachedResult(videoId);
      if (localResult) {
        console.log('[ScrollSafe] Local cache hit for', videoId);
        badge.showResult(badgeNode, localResult);
        await persistResult(videoId, title, channel, localResult, { force: false });
        return;
      }

      handleCacheMiss(videoId, badgeNode, title, channel);
    }

    async function handleDeepScan(candidate) {
      const { videoId, title, channel, badgeNode } = candidate;
      if (!videoId) return;

      if (state.activeDeepScans.has(videoId)) {
        badge.showDeepScanBusy(badgeNode);
        return;
      }

      state.activeDeepScans.add(videoId);
      badge.showDeepScanProgress(badgeNode);

      try {
        const result = await api.deepScan(videoId);
        if (state.currentVideoId === videoId) {
          badge.showResult(badgeNode, result);
        }
        await storage.cacheVideoResult(videoId, result);
        await persistResult(videoId, title, channel, result, { force: true });
      } catch (error) {
        console.error('[ScrollSafe] Deep scan failed for', videoId, error);
        if (state.currentVideoId === videoId) {
          badge.showDeepScanError(badgeNode);
        }
      } finally {
        state.activeDeepScans.delete(videoId);
      }
    }

    function detect() {
      const adaptersList = adapters || window.ScrollSafe.adapters || [];
      for (const adapter of adaptersList) {
        try {
          if (typeof adapter.match === 'function' && !adapter.match()) continue;
          const candidate = adapter.detectCandidate?.();
          if (!candidate) continue;

          const { mount } = candidate;
          if (!mount) continue;

          const badgeNode = badge.attachBadge(mount);
          if (!badgeNode) continue;

          candidate.badgeNode = badgeNode;
          badgeNode.onclick = (event) => {
            event.preventDefault();
            event.stopPropagation();
            handleDeepScan(candidate);
          };

          badge.showChecking(badgeNode);
          runPipeline(candidate);
          return;
        } catch (error) {
          console.error('[ScrollSafe] Adapter error:', adapter?.id, error);
        }
      }
    }

    return { detect };
  }

  window.ScrollSafe = window.ScrollSafe || {};
  window.ScrollSafe.createPipeline = createPipeline;
})();
