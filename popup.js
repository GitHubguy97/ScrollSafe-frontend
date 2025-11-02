// ScrollSafe Popup Script

// Load data when popup opens
document.addEventListener('DOMContentLoaded', loadData);

function loadData() {
  chrome.storage.local.get(['sessionStats', 'videoHistory'], (data) => {
    console.log('📊 Loaded data:', data);
    
    // Update stats
    updateStats(data.sessionStats);
    
    // Update video history
    updateVideoHistory(data.videoHistory);
  });
}

// Update session statistics
function updateStats(stats) {
  if (!stats) {
    // No data yet - everything stays at 0
    return;
  }
  
  document.getElementById('stat-checked').textContent = stats.checked || 0;
  document.getElementById('stat-ai').textContent = stats.aiDetected || 0;
  document.getElementById('stat-verified').textContent = stats.verified || 0;
  document.getElementById('stat-suspicious').textContent = stats.suspicious || 0;
}

// Update video history list
function updateVideoHistory(history) {
  const videoList = document.getElementById('video-list');
  
  if (!history || history.length === 0) {
    // Show empty state
    videoList.innerHTML = `
      <div class="empty-state">
        No videos checked yet.<br>
        Start browsing YouTube Shorts!
      </div>
    `;
    return;
  }
  
  // Build video list HTML
  videoList.innerHTML = history.map(video => {
    const badgeIcon = getBadgeIcon(video.result);
    const confidenceText = video.confidence > 0 
      ? `${Math.round(video.confidence * 100)}% confidence`
      : 'No confidence score';
    
    return `
      <div class="video-item" data-url="${video.url}">
        <div class="video-badge ${video.result === 'ai-detected' ? 'red' : video.result === 'verified' ? 'green' : video.result === 'suspicious' ? 'amber' : 'grey'}">
          ${badgeIcon}
        </div>
        <div class="video-info">
          <div class="video-title">${escapeHtml(video.title)}</div>
          <div class="video-channel">${escapeHtml(video.channel)}</div>
          <div class="video-confidence">${confidenceText}</div>
        </div>
      </div>
    `;
  }).join('');
  
  // Add click handlers to open videos
  document.querySelectorAll('.video-item').forEach(item => {
    item.addEventListener('click', () => {
      const url = item.getAttribute('data-url');
      chrome.tabs.create({ url: url });
    });
  });
}

// Get badge icon based on result
function getBadgeIcon(result) {
  switch(result) {
    case 'verified': return '✓';
    case 'ai-detected': return '🤖';
    case 'suspicious': return '⚠';
    default: return '?';
  }
}

// Escape HTML to prevent XSS
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Listen for storage changes and update in real-time
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local') {
    console.log('📊 Storage updated, reloading data');
    loadData();
  }
});