(() => {
  const PLATFORM_ID = 'instagram';
  const OVERLAY_HOST_ID = 'scrollsafe-instagram-overlay';
  const OVERLAY_WIDTH_ESTIMATE = 160;
  const OVERLAY_HEIGHT_OFFSET = 16;
  const OVERLAY_WIDTH_OFFSET = 16;
  const ACTION_CONTAINER_SELECTOR =
    'div.html-div.xdj266r.x14z9mp.xexx8yu.xyri2b.x18d9i69.x1c1uobl.x9f619.xjbqb8w.x78zum5.x15mokao.x1ga7v0g.x16uus16.xbiv7yw.x12nagc.x1uhb9sk.x1plvlek.xryxfnj.x1c4vz4f.x2lah0s.xdt5ytf.xqjyukv.x6s0dn4.x1oa3qoh.x13a6bvl.x1diwwjn.x1247r65';
  const REEL_PATH_REGEX = /^\/reels?\/[A-Za-z0-9_\-]+\/?$/i;
  const OPV_PATH_REGEX = /^\/p\/[A-Za-z0-9_\-]+\/?$/i; // Open-Post View
  const URL_POLL_INTERVAL_MS = 400;

  let overlayHost = null;
  let overlayMount = null;
  let overlayTrackingStarted = false;
  let overlayCurrentVideoId = null;
  let historyListenersInstalled = false;
  let currentPathname = location.pathname;
  let urlPollTimer = null;

  function match() {
    const result = location.hostname.includes('instagram.com');
    console.debug('[ScrollSafe][Instagram] match?', result, location.hostname);
    return result;
  }

  function shouldDisplayBadge(currentVideo, actionContainer) {
    if (!matchesEligiblePath()) return false;
    // On eligible paths, prefer video presence over action container
    if (currentVideo) return true;

    // For OPV posts (/p/{id}), be lenient - check if we can extract videoId from URL
    if (OPV_PATH_REGEX.test(location.pathname)) {
      const videoId = extractShortcodeFromPath();
      if (videoId) {
        console.debug('[ScrollSafe][Instagram] OPV path detected with videoId, showing badge');
        return true;  // Show badge for OPV if we can extract videoId from URL
      }
    }

    // Fall back to action container only if no video (for Reels)
    const container = actionContainer || getActionContainer();
    if (!container) return false;
    const rect = container.getBoundingClientRect();
    return rect && rect.width > 0 && rect.height > 0;
  }

  function matchesEligiblePath() {
    if (REEL_PATH_REGEX.test(location.pathname)) return true;
    if (OPV_PATH_REGEX.test(location.pathname)) return true;
    return false;
  }

  function getActionContainer() {
    return document.querySelector(ACTION_CONTAINER_SELECTOR);
  }

  function extractShortcodeFromPath() {
    let match = location.pathname.match(/\/reel\/([^/?#]+)/);
    if (match) return match[1];

    match = location.pathname.match(/\/reels\/([^/?#]+)/);
    if (match) return match[1];

    match = location.pathname.match(/\/p\/([^/?#]+)/);
    if (match) return match[1];

    const metaUrl = document.querySelector('meta[property="og:url"]')?.content;
    if (metaUrl) {
      const metaMatch =
        metaUrl.match(/\/(?:reels?|p)\/([^/?#]+)/);
      if (metaMatch) return metaMatch[1];
    }
    return null;
  }

  function extractShortcodeFromArticle(root) {
    if (!root) return null;
    const anchor =
      root.querySelector('a[href*="/reel/"], a[href*="/reels/"], a[href*="/p/"]');
    const href = anchor?.getAttribute('href');
    if (!href) return null;
    const match = href.match(/\/(?:reels?|p)\/([^/?#]+)/);
    return match ? match[1] : null;
  }

  function extractTitle(root = document) {
    const captionNode = root.querySelector?.('[data-testid="caption"]') || document.querySelector('[data-testid="caption"]');
    if (captionNode?.textContent?.trim()) {
      return captionNode.textContent.trim();
    }

    const metaTitle = document.querySelector('meta[property="og:title"]')?.content;
    if (metaTitle?.trim()) {
      return metaTitle.trim();
    }

    const docTitle = document.title?.trim();
    return docTitle || 'Unknown Title';
  }

  function extractChannel(root = document) {
    const header = root.querySelector?.('header') || document.querySelector('header');
    if (header) {
      const anchor = header.querySelector('a[href^="/"][role="link"]');
      if (anchor?.textContent?.trim()) {
        return anchor.textContent.trim();
      }
      const span = header.querySelector('span[dir="auto"]');
      if (span?.textContent?.trim()) {
        return span.textContent.trim();
      }
    }

    // Fallback: first profile link within the reel article
    const article = root.querySelector?.('article') || document.querySelector('article');
    if (article) {
      const profileLink = Array.from(article.querySelectorAll('a[href^="/"]')).find((el) => {
        const text = el.textContent?.trim();
        return text && !text.includes('/') && !text.includes(' ') && text.length <= 30;
      });
      if (profileLink?.textContent?.trim()) {
        return profileLink.textContent.trim();
      }
    }

    const ogTitle = document.querySelector('meta[property="og:title"]')?.content;
    if (ogTitle?.trim()) {
      const match = ogTitle.match(/^([^:]+):/);
      if (match) return match[1].trim();
    }

    return 'Unknown Creator';
  }

  function ensureOverlayMount() {
    if (overlayMount) return overlayMount;

    overlayHost = document.getElementById(OVERLAY_HOST_ID);
    if (!overlayHost) {
      overlayHost = document.createElement('div');
      overlayHost.id = OVERLAY_HOST_ID;
      Object.assign(overlayHost.style, {
        position: 'fixed',
        top: '0px',
        left: '0px',
        zIndex: '2147483647',
        pointerEvents: 'none',
        width: `${OVERLAY_WIDTH_ESTIMATE}px`,
      });
      overlayMount = document.createElement('div');
      overlayMount.style.pointerEvents = 'auto';
      overlayMount.style.display = 'inline-flex';
      overlayHost.appendChild(overlayMount);
      document.documentElement.appendChild(overlayHost);
    } else {
      overlayMount = overlayHost.firstElementChild;
    }
    return overlayMount;
  }

  function clearOverlayContents() {
    if (overlayHost) {
      overlayHost.style.display = 'none';
    }
    if (overlayMount) {
      overlayMount.setAttribute('data-scrollsafe-hidden', 'true');
      if (overlayMount.dataset) {
        delete overlayMount.dataset.scrollsafeBadgeVideoId;
      }
    }
  }

  function largestVisibleVideo() {
    const videos = Array.from(document.querySelectorAll('video'));
    let best = null;
    let bestArea = 0;
    for (const video of videos) {
      const rect = video.getBoundingClientRect();
      const visibleWidth = Math.max(0, Math.min(rect.right, innerWidth) - Math.max(rect.left, 0));
      const visibleHeight = Math.max(0, Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0));
      const area = visibleWidth * visibleHeight;
      if (area > bestArea && area > 120 * 120) {
        best = video;
        bestArea = area;
      }
    }
    return best;
  }

  function resolvePrimaryTarget(video, actionContainer) {
    return video || actionContainer || null;
  }

  function resolveArticle(video, actionContainer) {
    if (video) {
      const article = video.closest('article');
      if (article) return article;
    }
    if (actionContainer) {
      const article = actionContainer.closest('article');
      if (article) return article;
    }
    return document.querySelector('main article') || document.querySelector('article') || document;
  }

  function positionOverlay(targetElement) {
    if (!targetElement || !overlayHost) {
      clearOverlayContents();
      return;
    }
    overlayHost.style.display = 'block';
    if (overlayMount) {
      overlayMount.removeAttribute('data-scrollsafe-hidden');
    }
    const rect = targetElement.getBoundingClientRect();
    const fallbackLeft = Math.min(
      innerWidth - OVERLAY_WIDTH_ESTIMATE,
      Math.max(0, rect.right - OVERLAY_WIDTH_OFFSET - OVERLAY_WIDTH_ESTIMATE)
    );
    const sideLeft = Math.min(
      innerWidth - OVERLAY_WIDTH_ESTIMATE,
      Math.max(0, rect.right + OVERLAY_WIDTH_OFFSET)
    );
    const left = sideLeft >= rect.right ? sideLeft : fallbackLeft;
    const top = Math.max(0, rect.top + OVERLAY_HEIGHT_OFFSET);
    overlayHost.style.left = `${left}px`;
    overlayHost.style.top = `${top}px`;
  }

  function buildCandidate({ video, actionContainer }) {
    const mount = ensureOverlayMount();
    if (!mount) return null;

    let target = resolvePrimaryTarget(video, actionContainer);

    // For OPV posts, if no target found, try to use article or main as fallback
    if (!target && OPV_PATH_REGEX.test(location.pathname)) {
      target = document.querySelector('article') || document.querySelector('main');
      console.debug('[ScrollSafe][Instagram] OPV fallback target:', target ? 'found' : 'not found');
    }

    if (!target) {
      clearOverlayContents();
      return null;
    }

    positionOverlay(target);

    const article = resolveArticle(video, actionContainer);
    let videoId = extractShortcodeFromArticle(article);
    if (!videoId) {
      videoId = extractShortcodeFromPath();
    }
    if (!videoId) {
      return null;
    }

    const title = extractTitle(article);
    const channel = extractChannel(article);
    const captionNode = article?.querySelector?.('[data-testid="caption"]');
    const captionText = captionNode?.textContent?.trim() || title || '';
    const hashtagMatches = captionText.match(/#[\w]+/g) || [];
    const hashtags = hashtagMatches.map((tag) => tag.replace(/^#/, ''));

    const metadata = {
      title,
      description: captionText,
      hashtags,
      channel,
    };

    return {
      platform: PLATFORM_ID,
      videoId,
      title,
      channel,
      mount,
      url: window.location.href,
      metadata,
    };
  }

  function runTick() {
    const currentVideo = largestVisibleVideo();
    const actionContainer = getActionContainer();
    if (!shouldDisplayBadge(currentVideo, actionContainer)) {
      overlayCurrentVideoId = null;
      clearOverlayContents();
      return;
    }

    const candidate = buildCandidate({ video: currentVideo, actionContainer });
    if (!candidate) {
      overlayCurrentVideoId = null;
      clearOverlayContents();
      return;
    }

    if (candidate.videoId !== overlayCurrentVideoId) {
      overlayCurrentVideoId = candidate.videoId;
      const event = new CustomEvent('scrollsafe:instagram-candidate', { detail: candidate });
      window.dispatchEvent(event);
    }
  }

  function installHistoryListeners() {
    if (historyListenersInstalled) return;
    historyListenersInstalled = true;

    const wrapHistoryMethod = (method) => {
      const original = history[method];
      return function (...args) {
        const result = original.apply(this, args);
        queueMicrotask(checkUrlChange);
        return result;
      };
    };

    history.pushState = wrapHistoryMethod('pushState');
    history.replaceState = wrapHistoryMethod('replaceState');
    window.addEventListener('popstate', () => queueMicrotask(checkUrlChange));
    urlPollTimer = setInterval(checkUrlChange, URL_POLL_INTERVAL_MS);
  }

  function checkUrlChange() {
    if (location.pathname === currentPathname) {
      return;
    }
    currentPathname = location.pathname;
    overlayCurrentVideoId = null;
    clearOverlayContents();
    runTick();
  }

  function startOverlayTracking() {
    if (overlayTrackingStarted) return;
    overlayTrackingStarted = true;
    installHistoryListeners();

    const observer = new MutationObserver(() => runTick());
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    window.addEventListener('scroll', runTick, { passive: true });
    window.addEventListener('resize', runTick);
    document.addEventListener('visibilitychange', runTick);
    setInterval(runTick, 800);

    runTick();
  }

  function detectCandidate() {
    console.debug('[ScrollSafe][Instagram] detectCandidate invoked');
    const currentVideo = largestVisibleVideo();
    const actionContainer = getActionContainer();
    if (!shouldDisplayBadge(currentVideo, actionContainer)) {
      overlayCurrentVideoId = null;
      clearOverlayContents();
      return null;
    }

    startOverlayTracking();
    const candidate = buildCandidate({ video: currentVideo, actionContainer });
    if (candidate) {
      console.debug('[ScrollSafe][Instagram] candidate', candidate);
    }
    return candidate;
  }

  window.ScrollSafe = window.ScrollSafe || {};
  window.ScrollSafe.adapters = window.ScrollSafe.adapters || [];
  console.debug('[ScrollSafe][Instagram] adapter registered');
  window.ScrollSafe.adapters.push({
    id: PLATFORM_ID,
    match,
    detectCandidate
  });

  window.addEventListener('beforeunload', () => {
    if (urlPollTimer) {
      clearInterval(urlPollTimer);
      urlPollTimer = null;
    }
  });
})();
