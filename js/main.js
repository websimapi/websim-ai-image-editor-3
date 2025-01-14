import { websimConnection } from './websocket.js';
import { ImageEditor } from './editor/imageEditor.js';
import { Gallery } from './gallery/gallery.js';

class App {
  constructor() {
    this.editor = null;
    this.gallery = null;
  }

  async init() {
    // Wait for websocket connection to be ready
    await websimConnection.room.ready;
    
    this.editor = new ImageEditor(websimConnection.room);
    this.gallery = new Gallery(websimConnection.room);

    await this.gallery.init();
    this.editor.init();
    this.setupEventListeners();

    // Add window level functions
    window.generateImage = this.generateImage.bind(this);
    window.handleImageUpload = this.handleImageUpload.bind(this);
    window.addToGallery = this.addToGallery.bind(this);
    window.saveImage = this.saveImage.bind(this);
    window.setTool = (tool) => this.editor.setTool(tool);
    window.clearSelection = () => this.editor.clearSelection();
    window.resetImage = () => this.editor.resetImage();
    window.generateSelectionFill = () => this.editor.generateSelectionFill();
    window.commitText = () => this.editor.textTool.commitText();
    window.cancelText = () => this.editor.textTool.cancelText();
    window.showGalleryTab = (tab) => this.gallery.showTab(tab); 
    window.changePage = (delta) => this.gallery.changePage(delta);
    window.filterGallery = () => this.gallery.filter();
    window.loadGalleryImage = (id) => this.gallery.loadImage(id);
    window.showUserGallery = (username) => this.gallery.showUserGallery(username);
    window.clearUserFilter = () => this.gallery.clearUserFilter();
  }

  setupEventListeners() {
    document.getElementById('promptInput').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        this.generateImage();
      }
    });

    document.getElementById('colorPicker').addEventListener('input', (e) => {
      document.getElementById('colorPreview').style.backgroundColor = e.target.value;
      document.getElementById('colorValue').textContent = e.target.value.toUpperCase();
    });

    document.addEventListener('keydown', (e) => {
      if (e.shiftKey) this.editor.isShiftPressed = true;
      if (e.ctrlKey) this.editor.isCtrlPressed = true;
    });

    document.addEventListener('keyup', (e) => {
      if (!e.shiftKey) this.editor.isShiftPressed = false;
      if (!e.ctrlKey) this.editor.isCtrlPressed = false;
    });

    // Set initial color display
    const colorPicker = document.getElementById('colorPicker');
    document.getElementById('colorPreview').style.backgroundColor = colorPicker.value;
    document.getElementById('colorValue').textContent = colorPicker.value.toUpperCase();
  }

  async generateImage() {
    const prefixSelect = document.getElementById('prefixPrompt');
    const promptInput = document.getElementById('promptInput');
    const suffixSelect = document.getElementById('suffixPrompt');
    const fullPrompt = `${prefixSelect.value}${promptInput.value.trim()}${suffixSelect.value}`;

    const imageContainer = document.getElementById('imageContainer');
    const loadingSpinner = document.getElementById('loadingSpinner');
    const placeholderText = document.getElementById('placeholderText');
    const saveButton = document.getElementById('saveButton');
    const editorControls = document.getElementById('editorControls');
    const addGalleryButton = document.getElementById('addGalleryButton');

    if (!promptInput.value.trim()) {
      alert('Please enter a prompt!');
      return;
    }

    loadingSpinner.style.display = 'block';
    placeholderText.style.display = 'none';
    saveButton.style.display = 'none';
    addGalleryButton.style.display = 'none';

    const existingImages = imageContainer.querySelectorAll('img');
    existingImages.forEach(img => img.remove());

    const generatedImage = document.createElement('img');
    generatedImage.id = `generatedImage_${Date.now()}`;
    generatedImage.className = 'generated-image';
    generatedImage.style.display = 'none';
    generatedImage.crossOrigin = 'anonymous';
    generatedImage.src = fullPrompt;
    generatedImage.alt = fullPrompt;

    const initialSrc = generatedImage.src;
    
    generatedImage.onload = async () => {
      if (generatedImage.src !== initialSrc) {
        loadingSpinner.style.display = 'none';
        generatedImage.style.display = 'block';
        placeholderText.style.display = 'none';
        saveButton.style.display = 'block';
        addGalleryButton.style.display = 'block';
        this.editor.currentImage = generatedImage;
        
        try {
          await websimConnection.room.collection('gallery_images').create({
            prompt: fullPrompt,
            imageUrl: generatedImage.src, 
            views: 0,
            uses: 0,
            promptHistory: [{
              prompt: fullPrompt,
              timestamp: new Date().toISOString(),
              username: websimConnection.room.party.client.username
            }]
          });
          
          this.editor.setupEditor();
          
        } catch (error) {
          console.error('Error processing generated image:', error);
          alert('Failed to process generated image. Please try again.');
        }
      }
    };

    imageContainer.appendChild(generatedImage);
  }

  async handleImageUpload(event) {
    const file = event.target.files[0];
    if (file) {
      try {
        const imageUrl = await websimConnection.upload(file);
        
        const uploadedImage = new Image();
        uploadedImage.onload = () => {
          this.editor.currentImage = uploadedImage;
          this.editor.setupEditor();
        };
        uploadedImage.src = URL.createObjectURL(file);
        
        await websimConnection.room.collection('gallery_images').create({
          imageUrl: imageUrl,
          prompt: file.name,
          views: 0,
          uses: 0,
          modified: false
        });
        
      } catch (error) {
        console.error('Error uploading image:', error);
        alert('Failed to upload image. Please try again.');
      }
    }
  }

  async addToGallery() {
    const canvas = document.getElementById('editCanvas');
    const promptInput = document.getElementById('promptInput');
    const prefixSelect = document.getElementById('prefixPrompt');
    const suffixSelect = document.getElementById('suffixPrompt');
    const fullPrompt = `${prefixSelect.value}${promptInput.value.trim()}${suffixSelect.value}`;
    
    try {
      const sourceImage = this.gallery.images.find(img => 
        img.imageUrl === this.editor.currentImage.src
      );
      
      if (sourceImage) {
        await websimConnection.room.collection('gallery_images').update(sourceImage.id, {
          uses: (sourceImage.uses || 0) + 1,
          views: (sourceImage.views || 0) + 1
        });
      }
      
      const promptHistory = sourceImage ? 
        [...(sourceImage.promptHistory || [{
          prompt: sourceImage.prompt,
          timestamp: sourceImage.created_at,
          username: sourceImage.username
        }])] : [];
      
      promptHistory.push({
        prompt: fullPrompt,
        timestamp: new Date().toISOString(),
        username: websimConnection.room.party.client.username
      });
      
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      const file = new File([blob], 'edited-image.png', { type: 'image/png' });
      const imageUrl = await websimConnection.upload(file);
      
      await websimConnection.room.collection('gallery_images').create({
        prompt: fullPrompt,
        title: fullPrompt,
        imageUrl: imageUrl,
        views: 0,
        uses: 0,
        modified: true,
        promptHistory: promptHistory,
        sourceImageId: sourceImage?.id
      });
      
      alert('Image added to gallery successfully!');
      
    } catch (error) {
      console.error('Error adding to gallery:', error);
      alert('Failed to add image to gallery. Please try again.');
    }
  }

  saveImage() {
    const canvas = document.getElementById('editCanvas');
    const link = document.createElement('a');
    link.download = 'edited-image.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
  }
}

// Initialize app
window.addEventListener('DOMContentLoaded', async () => {
  const app = new App();
  await app.init();
});