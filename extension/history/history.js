document.addEventListener('DOMContentLoaded', async () => {
  const historyContainer = document.getElementById('history-container');
  const emptyState = document.getElementById('empty-state');
  const clearBtn = document.getElementById('clear-history-btn');

  // Load history from storage
  const loadHistory = async () => {
    try {
      const data = await chrome.storage.local.get(['history']);
      const history = data.history || [];

      if (history.length === 0) {
        historyContainer.style.display = 'none';
        emptyState.style.display = 'block';
        clearBtn.style.display = 'none';
        return;
      }

      historyContainer.style.display = 'grid';
      emptyState.style.display = 'none';
      clearBtn.style.display = 'flex';

      // Sort by newest first
      history.sort((a, b) => b.timestamp - a.timestamp);

      historyContainer.innerHTML = '';
      history.forEach(item => {
        const dateObj = new Date(item.timestamp);
        const dateStr = dateObj.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
        const timeStr = dateObj.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

        const card = document.createElement('div');
        card.className = 'history-card';
        card.innerHTML = `
          <div class="card-header">
            <span class="platform-badge">${item.platform || 'Unknown'}</span>
            <span class="time-stamp">${dateStr} ${timeStr}</span>
          </div>
          <div class="complexity-row">
            <div class="metric">
              <span class="metric-label">Time</span>
              <span class="metric-value">${item.time_complexity || 'N/A'}</span>
            </div>
            <div class="metric">
              <span class="metric-label">Space</span>
              <span class="metric-value">${item.space_complexity || 'N/A'}</span>
            </div>
          </div>
          <div class="language">${item.language ? item.language.toUpperCase() : 'UNKNOWN LANG'}</div>
        `;
        historyContainer.appendChild(card);
      });
    } catch (err) {
      console.error('Failed to load history:', err);
    }
  };

  clearBtn.addEventListener('click', async () => {
    if (confirm('Are you sure you want to clear your entire analysis history?')) {
      await chrome.storage.local.set({ history: [] });
      loadHistory();
    }
  });

  loadHistory();
});
