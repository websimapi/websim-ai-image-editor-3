// Prompt history management
export class PromptHistory {
  constructor(gallery) {
    this.gallery = gallery;
  }

  renderHistory(image) {
    if (!image.promptHistory || !image.promptHistory.length) {
      return `
        <div class="prompt-history">
          <div class="prompt-history-header" onclick="togglePromptHistory(this)">
            <span>Prompt History (1)</span>
            <svg class="expand-icon" width="12" height="12" viewBox="0 0 12 12">
              <path fill="currentColor" d="M6 8L2 4h8z"/>
            </svg>
          </div>
          <div class="prompt-history-entries" style="display: block;">
            <div class="prompt-history-entry">
              <div>Original prompt: ${image.prompt}</div>
              <div class="by-user">by <span class="username-link" onclick="showUserGallery('${image.username}')">${image.username}</span></div>
              <div class="timestamp">${new Date(image.created_at).toLocaleString()}</div>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="prompt-history">
        <div class="prompt-history-header" onclick="togglePromptHistory(this)">
          <span>Prompt History (${image.promptHistory.length})</span>
          <svg class="expand-icon" width="12" height="12" viewBox="0 0 12 12">
            <path fill="currentColor" d="M6 8L2 4h8z"/>
          </svg>
        </div>
        <div class="prompt-history-entries">
          ${image.promptHistory.map((entry, index) => `
            <div class="prompt-history-entry">
              <div>
                ${index === 0 ? 'Original prompt: ' : 
                  entry.type === 'selection-fill' ? 'Selection fill: ' : 
                  entry.type === 'text-edit' ? 'Text edit: ' : 
                  'Modified with: '}
                ${entry.prompt}
              </div>
              <div class="by-user">by <span class="username-link" onclick="showUserGallery('${entry.username || image.username}')">${entry.username || image.username}</span></div>
              <div class="timestamp">${new Date(entry.timestamp).toLocaleString()}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  togglePromptHistory(header) {
    const historyDiv = header.parentElement;
    historyDiv.classList.toggle('expanded');
    const entriesDiv = historyDiv.querySelector('.prompt-history-entries');
    if (historyDiv.classList.contains('expanded')) {
      entriesDiv.style.display = 'block';
    } else {
      entriesDiv.style.display = 'none';
    }
  }
}