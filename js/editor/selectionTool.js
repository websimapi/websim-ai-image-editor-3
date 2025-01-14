// Selection tool functionality
class SelectionTool {
  constructor(editor) {
    this.editor = editor;
    this.isShiftPressed = false;
    this.isCtrlPressed = false;
  }

  handleSelection() {
    const canvas = this.editor.canvas;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = (this.editor.event.clientX - rect.left) * (canvas.width / rect.width);
    const y = (this.editor.event.clientY - rect.top) * (canvas.height / rect.height);

    if (!this.isShiftPressed && !this.isCtrlPressed) {
      this.editor.currentSelection = null;
    }
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const newSelection = this.magicWandSelect(imageData, Math.round(x), Math.round(y), 32);

    if (this.isShiftPressed || this.isCtrlPressed) {
      if (this.editor.currentSelection) {
        for (let i = 0; i < this.editor.currentSelection.length; i++) {
          this.editor.currentSelection[i] = this.editor.currentSelection[i] || newSelection[i];
        }
      } else {
        this.editor.currentSelection = newSelection;
      }
    } else {
      this.editor.currentSelection = newSelection;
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
    const canvas = this.editor.canvas;
    const ctx = canvas.getContext('2d');
    
    ctx.putImageData(this.editor.originalImageData, 0, 0);
    
    if (!this.editor.currentSelection) return;
    
    const width = canvas.width;
    const height = canvas.height;
    
    ctx.strokeStyle = 'white';
    ctx.lineWidth = 2;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pos = y * width + x;
        if (this.editor.currentSelection[pos]) {
          const isEdge = 
            x > 0 && !this.editor.currentSelection[pos - 1] || 
            x < width - 1 && !this.editor.currentSelection[pos + 1] || 
            y > 0 && !this.editor.currentSelection[pos - width] || 
            y < height - 1 && !this.editor.currentSelection[pos + width];
            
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
}