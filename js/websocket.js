// WebSocket connection handling 
class WebsimConnection {
  constructor() {
    this.room = null;
    this.init();
  }

  async init() {
    this.room = new WebsimSocket();
    await this.room.ready; // Wait for connection to be ready
  }
}

// Export a singleton instance
export const websimConnection = new WebsimConnection();