// Main application initialization
document.addEventListener('DOMContentLoaded', () => {
  const editor = new ImageEditor();
  const gallery = new Gallery();
  
  // Initialize components
  editor.init();
  gallery.init();
  
  // Setup event listeners
  setupEventListeners(editor, gallery);
});

class ImageEditor {
  init() {
    const canvas = document.getElementById('editCanvas');
    const ctx = canvas.getContext('2d');
    const editorControls = document.getElementById('editorControls');
    const fillImagePrompt = document.getElementById('fillImagePrompt');
    const loadingSpinner = document.getElementById('loadingSpinner');
    const placeholderText = document.getElementById('placeholderText');

    loadingSpinner.style.display = 'none';
    placeholderText.style.display = 'none';
    
    if (currentImage) {
      canvas.width = currentImage.naturalWidth;
      canvas.height = currentImage.naturalHeight;
      ctx.drawImage(currentImage, 0, 0);
      originalImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      currentImage.style.display = 'none';
      canvas.style.display = 'block';
      editorControls.style.display = 'flex';
    } else {
      canvas.style.display = 'none';
      editorControls.style.display = 'flex';
    }
    
    fillImagePrompt.style.display = 'none';
    
    if (!canvas.hasEventListener) {
      canvas.addEventListener('click', handleCanvasClick);
      canvas.hasEventListener = true;
    }
  }
}

class Gallery {
  init() {
    const galleryEl = document.getElementById('gallery');
    let images = [...galleryImages];
    
    if (currentUserFilter) {
      images = images.filter(img => {
        const isCreator = img.username === currentUserFilter;
        const hasModifications = img.promptHistory?.some(entry => 
          entry.username === currentUserFilter
        );
        return isCreator || hasModifications;
      });
    } else if (currentSearch) {
      const searchLower = currentSearch.toLowerCase();
      images = images.filter(img => 
        img.prompt.toLowerCase().includes(searchLower) || 
        img.username.toLowerCase().includes(searchLower)
      );
    }

    if (currentUserFilter) {
      document.getElementById('userFilterInfo').style.display = 'flex';
      document.getElementById('userFilterName').textContent = currentUserFilter;
    } else {
      document.getElementById('userFilterInfo').style.display = 'none';
    }

    switch (currentTab) {
      case 'popular':
        images.sort((a, b) => (b.views || 0) - (a.views || 0));
        break;
      case 'my':
        images = images.filter(img => {
          const isOriginalCreator = img.username === room.party.client.username;
          const hasModifications = img.promptHistory?.some(entry => 
            entry.username === room.party.client.username && 
            entry.timestamp !== img.created_at
          );
          return isOriginalCreator || hasModifications;
        });
        break;
      default:
        images.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    }

    const start = (currentPage - 1) * itemsPerPage;
    const end = start + itemsPerPage;
    const paginatedImages = images.slice(start, end);

    if (paginatedImages.length === 0) {
      galleryEl.innerHTML = `
        <div class="no-results">
          ${currentUserFilter ? 'No images found by this user' : currentSearch ? 'No images found matching your search' : 'No images available'}
        </div>
      `;
      document.getElementById('prevPage').disabled = true;
      document.getElementById('nextPage').disabled = true;
      document.getElementById('pageInfo').textContent = `Page ${currentPage} of ${Math.ceil(images.length / itemsPerPage)}`;
      return;
    }

    galleryEl.innerHTML = paginatedImages.map(img => `
      <div class="gallery-item">
        <div 
          class="gallery-item-image" 
          style="background-image: url('${img.imageUrl}')"
          onclick="loadGalleryImage('${img.id}')"
          role="img" 
          aria-label="${img.prompt}"
        ></div>
        <div class="metadata">
          <div class="image-title" ${img.username === room.party.client.username ? 'onclick="editTitle(\'' + img.id + '\')"' : ''}>
            ${img.title || img.prompt}
            ${img.username === room.party.client.username ? '<span class="edit-icon">✎</span>' : ''}
          </div>
          <div>${img.modified ? '(Remix)' : ''}</div>
          <div class="prompt-history">
            ${renderPromptHistory(img)}
          </div>
          <div>by ${img.username}</div>
          <div>${new Date(img.created_at).toLocaleDateString()}</div>
        </div>
        <div class="stats">
          <span>${img.views || 0} views</span>
          <span>${img.uses || 0} uses</span>
        </div>
        ${img.username === room.party.client.username ? `
          <div class="gallery-item-controls">
            <button class="edit-button" onclick="editImage('${img.id}')" title="Edit Image">
              <svg viewBox="0 0 24 24">
                <path d="M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z"/>
              </svg>
            </button>
            <button class="delete-button" onclick="deleteImage('${img.id}')" title="Delete Image">
              <svg viewBox="0 0 24 24">
                <path d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/>
              </svg>
            </button>
          </div>
        ` : ''}
      </div>
    `).join('');
    
    document.getElementById('prevPage').disabled = currentPage === 1;
    document.getElementById('nextPage').disabled = currentPage === Math.ceil(images.length / itemsPerPage);
    document.getElementById('pageInfo').textContent = `Page ${currentPage} of ${Math.ceil(images.length / itemsPerPage)}`;
  }
}

function setupEventListeners(editor, gallery) {
  // ...existing event listener setup...
}

function handleCanvasClick(e) {
  const canvas = document.getElementById('editCanvas');
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) * (canvas.width / rect.width);
  const y = (e.clientY - rect.top) * (canvas.height / rect.height);

  if (!isShiftPressed && !isCtrlPressed) {
    currentSelection = null;
  }
  const imageData = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
  const newSelection = magicWandSelect(imageData, Math.round(x), Math.round(y), 32);

  if (isShiftPressed || isCtrlPressed) {
    if (currentSelection) {
      for (let i = 0; i < currentSelection.length; i++) {
        currentSelection[i] = currentSelection[i] || newSelection[i];
      }
    } else {
      currentSelection = newSelection;
    }
  } else {
    currentSelection = newSelection;
  }

  drawSelectionOverlay();
}

function magicWandSelect(imageData, startX, startY, tolerance) {
  const width = imageData.width;
  const height = imageData.height;
  const pixels = imageData.data;
  const visited = new Uint8Array(width * height);
  const selected = new Uint8Array(width * height);
  
  const startPos = (startY * width + startX) * 4;
  const startR = pixels[startPos];
  const startG = pixels[startPos + 1];
  const startB = pixels[startPos + 2];
  
  const stack = [[startX, startY]];
  
  while (stack.length) {
    const [x, y] = stack.pop();
    const pos = y * width + x;
    
    if (x < 0 || x >= width || y < 0 || y >= height || visited[pos]) {
      continue;
    }
    
    const pixelPos = pos * 4;
    const r = pixels[pixelPos];
    const g = pixels[pixelPos + 1];
    const b = pixels[pixelPos + 2];
    
    const colorDiff = Math.sqrt(
      Math.pow(r - startR, 2) + 
      Math.pow(g - startG, 2) + 
      Math.pow(b - startB, 2)
    );
    
    if (colorDiff <= tolerance) {
      visited[pos] = 1;
      selected[pos] = 1;
      stack.push(
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1]
      );
    }
  }
  
  return selected;
}

function drawSelectionOverlay() {
  const canvas = document.getElementById('editCanvas');
  const ctx = canvas.getContext('2d');
  
  ctx.putImageData(originalImageData, 0, 0);
  
  if (!currentSelection) return;
  
  const width = canvas.width;
  const height = canvas.height;
  
  ctx.strokeStyle = 'white';
  ctx.lineWidth = 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const pos = y * width + x;
      if (currentSelection[pos]) {
        const isEdge = 
          x > 0 && !currentSelection[pos - 1] || 
          x < width - 1 && !currentSelection[pos + 1] || 
          y > 0 && !currentSelection[pos - width] || 
          y < height - 1 && !currentSelection[pos + width];
          
        if (isEdge) {
          ctx.fillStyle = 'white';
          ctx.fillRect(x - 1, y - 1, 3, 3);
          ctx.strokeStyle = 'black';
          ctx.strokeRect(x - 1, y - 1, 3, 3);
        }
      }
    }
  }
}

function renderPromptHistory(image) {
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

function togglePromptHistory(header) {
  const historyDiv = header.parentElement;
  historyDiv.classList.toggle('expanded');
  const entriesDiv = historyDiv.querySelector('.prompt-history-entries');
  if (historyDiv.classList.contains('expanded')) {
    entriesDiv.style.display = 'block';
  } else {
    entriesDiv.style.display = 'none';
  }
}

function showUserGallery(username) {
  currentUserFilter = username;
  currentPage = 1;  // Reset to first page
  renderGallery();
}

function clearUserFilter() {
  currentUserFilter = null;
  renderGallery();
}

let room;
let galleryImages = [];
let currentTab = 'recent';
let currentPage = 1;
let itemsPerPage = 10;
let currentEditId = null;
let currentSearch = '';
let currentImage = null;
let originalImageData = null;
let currentSelection = null;
let isShiftPressed = false;
let isCtrlPressed = false;
let selectionCanvas = null;
let selectionCtx = null;
let currentTextPosition = null;
let textPreview = null;
let currentUserFilter = null;

async function initGallery() {
  galleryImages = await room.collection('gallery_images').getList();
  room.collection('gallery_images').subscribe(images => {
    galleryImages = images;
    renderGallery();
  });
  renderGallery();
}

function renderGallery() {
  const galleryEl = document.getElementById('gallery');
  let images = [...galleryImages];
  
  if (currentUserFilter) {
    images = images.filter(img => {
      const isCreator = img.username === currentUserFilter;
      const hasModifications = img.promptHistory?.some(entry => 
        entry.username === currentUserFilter
      );
      return isCreator || hasModifications;
    });
  } else if (currentSearch) {
    const searchLower = currentSearch.toLowerCase();
    images = images.filter(img => 
      img.prompt.toLowerCase().includes(searchLower) || 
      img.username.toLowerCase().includes(searchLower)
    );
  }

  if (currentUserFilter) {
    document.getElementById('userFilterInfo').style.display = 'flex';
    document.getElementById('userFilterName').textContent = currentUserFilter;
  } else {
    document.getElementById('userFilterInfo').style.display = 'none';
  }

  switch (currentTab) {
    case 'popular':
      images.sort((a, b) => (b.views || 0) - (a.views || 0));
      break;
    case 'my':
      images = images.filter(img => {
        const isOriginalCreator = img.username === room.party.client.username;
        const hasModifications = img.promptHistory?.some(entry => 
          entry.username === room.party.client.username && 
          entry.timestamp !== img.created_at
        );
        return isOriginalCreator || hasModifications;
      });
      break;
    default:
      images.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  const start = (currentPage - 1) * itemsPerPage;
  const end = start + itemsPerPage;
  const paginatedImages = images.slice(start, end);

  if (paginatedImages.length === 0) {
    galleryEl.innerHTML = `
      <div class="no-results">
        ${currentUserFilter ? 'No images found by this user' : currentSearch ? 'No images found matching your search' : 'No images available'}
      </div>
    `;
    document.getElementById('prevPage').disabled = true;
    document.getElementById('nextPage').disabled = true;
    document.getElementById('pageInfo').textContent = `Page ${currentPage} of ${Math.ceil(images.length / itemsPerPage)}`;
    return;
  }

  galleryEl.innerHTML = paginatedImages.map(img => `
    <div class="gallery-item">
      <div 
        class="gallery-item-image" 
        style="background-image: url('${img.imageUrl}')"
        onclick="loadGalleryImage('${img.id}')"
        role="img" 
        aria-label="${img.prompt}"
      ></div>
      <div class="metadata">
        <div class="image-title" ${img.username === room.party.client.username ? 'onclick="editTitle(\'' + img.id + '\')"' : ''}>
          ${img.title || img.prompt}
          ${img.username === room.party.client.username ? '<span class="edit-icon">✎</span>' : ''}
        </div>
        <div>${img.modified ? '(Remix)' : ''}</div>
        <div class="prompt-history">
          ${renderPromptHistory(img)}
        </div>
        <div>by ${img.username}</div>
        <div>${new Date(img.created_at).toLocaleDateString()}</div>
      </div>
      <div class="stats">
        <span>${img.views || 0} views</span>
        <span>${img.uses || 0} uses</span>
      </div>
      ${img.username === room.party.client.username ? `
        <div class="gallery-item-controls">
          <button class="edit-button" onclick="editImage('${img.id}')" title="Edit Image">
            <svg viewBox="0 0 24 24">
              <path d="M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z"/>
            </svg>
          </button>
          <button class="delete-button" onclick="deleteImage('${img.id}')" title="Delete Image">
            <svg viewBox="0 0 24 24">
              <path d="M19,4H15.5L14.5,3H9.5L8.5,4H5V6H19M6,19A2,2 0 0,0 8,21H16A2,2 0 0,0 18,19V7H6V19Z"/>
            </svg>
          </button>
        </div>
      ` : ''}
    </div>
  `).join('');
  
  document.getElementById('prevPage').disabled = currentPage === 1;
  document.getElementById('nextPage').disabled = currentPage === Math.ceil(images.length / itemsPerPage);
  document.getElementById('pageInfo').textContent = `Page ${currentPage} of ${Math.ceil(images.length / itemsPerPage)}`;
}

window.addEventListener('load', async () => {
  room = new WebsimSocket();
  await initGallery();
});