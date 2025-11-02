(() => {
  const SESSION_KEY = 'sessionStats';
  const HISTORY_KEY = 'videoHistory';

  function storageGet(keys) {
    return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
  }

  function storageSet(values) {
    return new Promise((resolve) => chrome.storage.local.set(values, resolve));
  }

  function defaultStats() {
    return {
      checked: 0,
      aiDetected: 0,
      verified: 0,
      suspicious: 0,
      unknown: 0
    };
  }

  async function getCachedResult(videoId) {
    const key = `video_${videoId}`;
    const data = await storageGet([key]);
    return data[key] || null;
  }

  async function cacheVideoResult(videoId, result) {
    const key = `video_${videoId}`;
    await storageSet({ [key]: result });
  }

  async function updateSessionHistory({ videoId, title, channel, result, force = false }) {
    const data = await storageGet([SESSION_KEY, HISTORY_KEY]);
    let stats = data[SESSION_KEY] || defaultStats();
    let history = Array.isArray(data[HISTORY_KEY]) ? data[HISTORY_KEY].slice() : [];

    const verdict = result.result || 'unknown';

    if (!force) {
      stats.checked += 1;
      increment(stats, verdict);
    } else {
      const previous = history.find((entry) => entry.videoId === videoId);
      if (previous) {
        decrement(stats, previous.result);
      }
      history = history.filter((entry) => entry.videoId !== videoId);
      increment(stats, verdict);
    }

    const entry = {
      videoId,
      title,
      channel,
      url: `https://www.youtube.com/shorts/${videoId}`,
      result: verdict,
      confidence: result.confidence,
      reason: result.reason,
      timestamp: Date.now()
    };

    history.unshift(entry);
    if (history.length > 5) {
      history = history.slice(0, 5);
    }

    await storageSet({
      [SESSION_KEY]: stats,
      [HISTORY_KEY]: history
    });
  }

  function increment(stats, result) {
    switch (result) {
      case 'ai-detected':
        stats.aiDetected += 1;
        break;
      case 'verified':
        stats.verified += 1;
        break;
      case 'suspicious':
        stats.suspicious += 1;
        break;
      default:
        stats.unknown += 1;
        break;
    }
  }

  function decrement(stats, result) {
    switch (result) {
      case 'ai-detected':
        stats.aiDetected = Math.max(0, stats.aiDetected - 1);
        break;
      case 'verified':
        stats.verified = Math.max(0, stats.verified - 1);
        break;
      case 'suspicious':
        stats.suspicious = Math.max(0, stats.suspicious - 1);
        break;
      default:
        stats.unknown = Math.max(0, stats.unknown - 1);
        break;
    }
  }

  window.ScrollSafe = window.ScrollSafe || {};
  window.ScrollSafe.storage = {
    getCachedResult,
    cacheVideoResult,
    updateSessionHistory
  };
})();
