export const P2P = {
  peer: null,
  conn: null,
  isHost: false,
  onConnected: null,
  onData: null,

  async host() {
    this.isHost = true;
    this.peer = new Peer(); // rastgele ID
    return new Promise((resolve, reject) => {
      this.peer.on('open', id => resolve(id));
      this.peer.on('error', reject);
      this.peer.on('connection', conn => {
        this.conn = conn;
        this._setupConn();
      });
    });
  },

  async join(roomId) {
    this.isHost = false;
    this.peer = new Peer();
    return new Promise((resolve, reject) => {
      this.peer.on('open', () => {
        this.conn = this.peer.connect(roomId, { reliable: true });
        this._setupConn();
        this.conn.on('open', () => resolve());
        this.conn.on('error', reject);
      });
      this.peer.on('error', reject);
    });
  },

  _setupConn() {
    this.conn.on('open', () => {
      if (this.onConnected) this.onConnected();
    });
    this.conn.on('data', data => {
      if (this.onData) this.onData(data);
    });
  },

  send(data) {
    if (this.conn && this.conn.open) this.conn.send(data);
  },

  disconnect() {
    if (this.conn) this.conn.close();
    if (this.peer) this.peer.destroy();
    this.conn = null;
    this.peer = null;
  }
};