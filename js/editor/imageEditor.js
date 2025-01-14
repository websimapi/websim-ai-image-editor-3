// Core image editing functionality
class ImageEditor {
  constructor() {
    this.currentImage = null;
    this.originalImageData = null;
    this.currentSelection = null;
    this.isShiftPressed = false;
    this.isCtrlPressed = false;
    this.selectionCanvas = null;
    this.selectionCtx = null;
    this.currentTextPosition = null;
    this.textPreview = null;
  }

  setupEditor() {
    const canvas = document.getElementById('editCanvas');
    const ctx = canvas.getContext('2d');
    const editorControls = document.getElementById('editorControls');
    const fillImagePrompt = document.getElementById('fillImagePrompt');
    const loadingSpinner = document.getElementById('loadingSpinner');
    const placeholderText = document.getElementById('placeholderText');

    loadingSpinner.style.display = 'none';
    placeholderText.style.display = 'none';

    if (this.currentImage) {
      canvas.width = this.currentImage.naturalWidth;
      canvas.height = this.currentImage.naturalHeight;
      ctx.drawImage(this.currentImage, 0, 0);
      this.originalImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      this.currentImage.style.display = 'none';
      canvas.style.display = 'block';
      editorControls.style.display = 'flex';
    } else {
      canvas.style.display = 'none';
      editorControls.style.display = 'flex';
    }

    fillImagePrompt.style.display = 'none';

    if (!canvas.hasEventListener) {
      canvas.addEventListener('click', this.handleCanvasClick.bind(this));
      canvas.hasEventListener = true;
    }
  }

  handleCanvasClick(e) {
    const canvas = document.getElementById('editCanvas');
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);

    if (!this.isShiftPressed && !this.isCtrlPressed) {
      this.currentSelection = null;
    }

    const imageData = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    const newSelection = this.magicWandSelect(imageData, Math.round(x), Math.round(y), 32);

    if (this.isShiftPressed || this.isCtrlPressed) {
      if (this.currentSelection) {
        for (let i = 0; i < this.currentSelection.length; i++) {
          this.currentSelection[i] = this.currentSelection[i] || newSelection[i];
        }
      } else {
        this.currentSelection = newSelection;
      }
    } else {
      this.currentSelection = newSelection;
    }

    this.drawSelectionOverlay();
  }

  magicWandSelect(imageData, startX, startY, tolerance) {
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

  drawSelectionOverlay() {
    const canvas = document.getElementById('editCanvas');
    const ctx = canvas.getContext('2d');

    ctx.putImageData(this.originalImageData, 0, 0);

    if (!this.currentSelection) return;

    const width = canvas.width;
    const height = canvas.height;

    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pos = y * width + x;
        if (this.currentSelection[pos]) {
          const isEdge =
            x > 0 && !this.currentSelection[pos - 1] ||
            x < width - 1 && !this.currentSelection[pos + 1] ||
            y > 0 && !this.currentSelection[pos - width] ||
            y < height - 1 && !this.currentSelection[pos + width];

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

  setTool(tool) {
    const canvas = document.getElementById('editCanvas');
    const fillImagePrompt = document.getElementById('fillImagePrompt');
    const textControls = document.getElementById('textControls');

    document.querySelectorAll('.tool-button').forEach(btn => btn.classList.remove('active'));

    const toolButton = document.getElementById(`${tool}Tool`);
    if (toolButton) {
      toolButton.classList.add('active');
    }

    if (tool === 'fillSelection' && this.currentSelection) {
      fillImagePrompt.style.display = 'none';
      this.fillSelection();
    } else if (tool === 'setAlpha' && this.currentSelection) {
      fillImagePrompt.style.display = 'none';
      this.setSelectionAlpha();
    } else if (tool === 'fillWithImage' && this.currentSelection) {
      fillImagePrompt.style.display = 'flex';
    } else if (tool === 'text') {
      canvas.style.cursor = 'text';
    } else {
      fillImagePrompt.style.display = 'none';
      textControls.style.display = 'none';
      canvas.style.cursor = tool === 'magicWand' ? 'crosshair' : 'default';
    }
  }

  fillSelection() {
    if (!this.currentSelection) return;

    const canvas = document.getElementById('editCanvas');
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    const color = document.getElementById('colorPicker').value;
    const r = parseInt(color.substr(1, 2), 16);
    const g = parseInt(color.substr(3, 2), 16);
    const b = parseInt(color.substr(5, 2), 16);

    for (let i = 0; i < this.currentSelection.length; i++) {
      if (this.currentSelection[i]) {
        const pixelPos = i * 4;
        pixels[pixelPos] = r;
        pixels[pixelPos + 1] = g;
        pixels[pixelPos + 2] = b;
      }
    }

    ctx.putImageData(imageData, 0, 0);
    this.originalImageData = imageData;
  }

  setSelectionAlpha() {
    if (!this.currentSelection) return;

    const canvas = document.getElementById('editCanvas');
    const ctx = canvas.getContext('2d');
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;

    for (let i = 0; i < this.currentSelection.length; i++) {
      if (this.currentSelection[i]) {
        const pixelPos = i * 4;
        pixels[pixelPos + 3] = 0;
      }
    }

    ctx.putImageData(imageData, 0, 0);
    this.originalImageData = imageData;
  }

  clearSelection() {
    this.currentSelection = null;
    const canvas = document.getElementById('editCanvas');
    const ctx = canvas.getContext('2d');
    ctx.putImageData(this.originalImageData, 0, 0);
  }

  resetImage() {
    const canvas = document.getElementById('editCanvas');
    const ctx = canvas.getContext('2d');
    ctx.putImageData(this.originalImageData, 0, 0);
    this.currentSelection = null;
  }
}