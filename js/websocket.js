// WebSocket connection handling 
class WebsimConnection {
  constructor() {
    this.room = null;
    this.init();
  }

  async init() {
    this.room = new WebsimSocket();
    // WebsimSocket doesn't need explicit connect() - it connects automatically
  }
}

// Export a singleton instance
export const websimConnection = new WebsimConnection();