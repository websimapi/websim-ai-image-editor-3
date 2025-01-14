// WebSocket connection handling 
export class WebsimConnection {
  constructor() {
    this.room = null;
    this.init();
  }

  async init() {
    this.room = new WebsimSocket();
  }
}

// Export a singleton instance
export const websimConnection = new WebsimConnection();