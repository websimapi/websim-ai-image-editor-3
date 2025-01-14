// Text tool functionality
class TextTool {
  constructor(editor) {
    this.editor = editor;
    this.currentPosition = null;
    this.preview = null;
  }

  handleTextTool(clientX, clientY, canvasX, canvasY) {
    const textControls = document.getElementById('textControls');
    const canvas = document.getElementById('editCanvas');
    const rect = canvas.getBoundingClientRect();
    
    // Remove existing preview
    if (this.preview) {
      this.preview.remove();
    }
    
    // Create new preview at click position
    this.preview = document.createElement('div');
    this.preview.className = 'text-preview';
    this.preview.style.position = 'fixed';
    this.preview.style.left = `${clientX}px`;
    this.preview.style.top = `${clientY}px`;

    // Calculate scale factor between canvas display size and actual size
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;

    // Store scale factors with position
    this.currentPosition = { 
      x: canvasX, 
      y: canvasY,
      scaleX,
      scaleY
    };

    document.body.appendChild(this.preview);
    
    // Position controls below preview
    const controlsHeight = 100; 
    const controlsWidth = 250;  
    
    let top = clientY + 30; 
    let left = clientX;
    
    // Adjust vertical position if too close to bottom
    if (top + controlsHeight > window.innerHeight) {
      top = window.innerHeight - controlsHeight - 10;
    }
    
    // Adjust horizontal position if too close to right edge
    if (left + controlsWidth > window.innerWidth) {
      left = window.innerWidth - controlsWidth - 10;
    }
    
    textControls.style.display = 'flex';
    textControls.style.left = `${left}px`;
    textControls.style.top = `${top}px`;
    
    const textInput = document.getElementById('textInput');
    textInput.focus();
    
    this.updateTextPreview();
  }

  updateTextPreview() {
    if (!this.preview || !this.currentPosition) return;
    
    const text = document.getElementById('textInput').value;
    const fontFamily = document.getElementById('fontFamily').value;
    const fontSize = document.getElementById('fontSize').value;
    const color = document.getElementById('textColor').value;
    
    this.preview.style.fontFamily = fontFamily;
    this.preview.style.fontSize = `${fontSize}px`;
    this.preview.style.color = color;
    this.preview.style.pointerEvents = 'none';
    this.preview.textContent = text || 'Enter text...';
  }

  async commitText() {
    if (!this.currentPosition) return;
      
    const canvas = document.getElementById('editCanvas');
    const ctx = canvas.getContext('2d');
    const text = document.getElementById('textInput').value;
      
    if (!text.trim()) {
      this.cancelText();
      return;
    }
      
    ctx.save();
      
    const fontFamily = document.getElementById('fontFamily').value;
    const fontSize = document.getElementById('fontSize').value;
    const color = document.getElementById('textColor').value;
      
    // Scale the font size based on the canvas scaling
    const scaledFontSize = fontSize * this.currentPosition.scaleX;
    ctx.font = `${scaledFontSize}px ${fontFamily}`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';  
  
    ctx.fillText(text, this.currentPosition.x, this.currentPosition.y);
      
    ctx.restore();
      
    const originalImageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

    // Add text modification to prompt history if a gallery image is being edited
    const sourceImage = galleryImages.find(img => img.imageUrl === currentImage.src);
      
    if (sourceImage) {
      // Get the base prompt history - either from the current image or create new from source
      const basePromptHistory = galleryImages.find(img => 
        img.imageUrl === currentImage.src
      )?.promptHistory || [{
        prompt: sourceImage.prompt,
        timestamp: sourceImage.created_at,
        username: sourceImage.username
      }];
      
      // Create a fresh copy to avoid reference issues
      const promptHistory = [...basePromptHistory];
      
      // Add text modification entry
      promptHistory.push({
        prompt: `Added text: "${text}" (${fontFamily}, ${fontSize}px, ${color})`,
        timestamp: new Date().toISOString(),
        type: 'text-edit',
        username: room.party.client.username
      });
      
      // Create new modified image entry
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      const file = new File([blob], 'edited-image.png', { type: 'image/png' });
      const imageUrl = await websim.upload(file);
      
      await room.collection('gallery_images').create({
        prompt: sourceImage.prompt,
        title: sourceImage.title || sourceImage.prompt,
        imageUrl: imageUrl,
        views: 0,
        uses: 0,
        modified: true,
        promptHistory: promptHistory,
        sourceImageId: sourceImage.id
      });

      // Update usage count of source image
      await room.collection('gallery_images').update(sourceImage.id, {
        uses: (sourceImage.uses || 0) + 1
      });

      // Update the current image reference
      currentImage.src = imageUrl;
    }
      
    this.cancelText();
  }

  cancelText() {
    const textControls = document.getElementById('textControls');
    textControls.style.display = 'none';
    document.getElementById('textInput').value = '';
      
    if (this.preview) {
      this.preview.remove();
      this.preview = null;
    }
      
    this.currentPosition = null;
  }
}