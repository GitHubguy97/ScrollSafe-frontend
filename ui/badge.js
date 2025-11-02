(() => {
  const ICONS = {
    verified: '✔',
    aiDetected: '🤖',
    suspicious: '⚠',
    unknown: '?',
    scanning: '⏳',
    error: '✖'
  };

  const TOOLTIP_CHECKING = 'Checking authenticity...';
  const TOOLTIP_DEEP_PROGRESS = 'Running deep AI scan... (may take ~10s)';
  const TOOLTIP_DEEP_BUSY = 'Deep scan already in progress...';
  const TOOLTIP_DEEP_ERROR = 'Deep scan failed - click to retry';

  function attachBadge(mount) {
    if (!mount) return null;
    if (!mount.style.position) {
      mount.style.position = 'relative';
    }

    let badge = mount.querySelector('.scrollsafe-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'scrollsafe-badge grey pulsing';
      badge.textContent = ICONS.unknown;
      badge.setAttribute('data-tooltip', TOOLTIP_CHECKING);
      mount.appendChild(badge);
    }
    return badge;
  }

  function showChecking(node) {
    if (!node) return;
    node.className = 'scrollsafe-badge grey pulsing';
    node.textContent = ICONS.unknown;
    node.setAttribute('data-tooltip', TOOLTIP_CHECKING);
  }

  function showResult(node, result) {
    if (!node || !result) return;
    node.classList.remove('pulsing');

    const confidence = typeof result.confidence === 'number'
      ? Math.round(result.confidence * 100)
      : null;
    const suffix = confidence != null ? ` (${confidence}% confidence)` : '';
    const reason = result.reason || 'No additional details provided.';

    switch (result.result) {
      case 'verified':
        node.className = 'scrollsafe-badge green';
        node.textContent = ICONS.verified;
        node.setAttribute('data-tooltip', `Verified • ${reason}${suffix}`);
        break;
      case 'suspicious':
        node.className = 'scrollsafe-badge amber';
        node.textContent = ICONS.suspicious;
        node.setAttribute('data-tooltip', `Suspicious • ${reason}${suffix}`);
        break;
      case 'ai-detected':
        node.className = 'scrollsafe-badge red';
        node.textContent = ICONS.aiDetected;
        node.setAttribute('data-tooltip', `AI-detected • ${reason}${suffix}`);
        break;
      default:
        showUnknown(node, reason);
        break;
    }
  }

  function showUnknown(node, reason) {
    if (!node) return;
    node.className = 'scrollsafe-badge grey';
    node.textContent = ICONS.unknown;
    node.setAttribute('data-tooltip', reason || 'Unknown authenticity - no data available.');
  }

  function showDeepScanProgress(node) {
    if (!node) return;
    node.className = 'scrollsafe-badge grey pulsing';
    node.textContent = ICONS.scanning;
    node.setAttribute('data-tooltip', TOOLTIP_DEEP_PROGRESS);
  }

  function showDeepScanBusy(node) {
    if (!node) return;
    node.setAttribute('data-tooltip', TOOLTIP_DEEP_BUSY);
  }

  function showDeepScanError(node) {
    if (!node) return;
    node.className = 'scrollsafe-badge grey';
    node.textContent = ICONS.error;
    node.setAttribute('data-tooltip', TOOLTIP_DEEP_ERROR);
  }

  window.ScrollSafe = window.ScrollSafe || {};
  window.ScrollSafe.badge = {
    attachBadge,
    showChecking,
    showResult,
    showUnknown,
    showDeepScanProgress,
    showDeepScanBusy,
    showDeepScanError
  };
})();
