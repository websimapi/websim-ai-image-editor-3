// WebSocket connection handling 
class WebsimConnection {
  constructor() {
    this.room = new WebsimSocket();
    this.init();
  }

  init() {
    // Connection initialization logic can be added here
    // For example, establishing a connection, setting up event listeners, etc.
    this.room.connect();
  }
}

const websimConnection = new WebsimConnection();