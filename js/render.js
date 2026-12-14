export const Render = {
  canvas: null,
  ctx: null,
  W: 0, H: 0,

  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.resize();
    window.addEventListener('resize', () => this.resize());
  },

  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.W = window.innerWidth;
    this.H = window.innerHeight;
    this.canvas.width  = this.W * dpr;
    this.canvas.height = this.H * dpr;
    this.canvas.style.width  = this.W + 'px';
    this.canvas.style.height = this.H + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  },

  // 3B dünya -> 2B ekran projeksiyonu
  project(x, y, z) {
    const cx = this.W / 2;
    const cy = this.H * 0.55;
    const scale = this.W * 0.45;
    // Perspektif
    const persp = 1 / (1 + (z + 1) * 0.35);
    const sx = cx + x * scale * persp;
    const sy = cy - y * scale * 0.6 * persp + z * scale * 0.35 * persp;
    const r = scale * 0.03 * persp;
    return { sx, sy, r, persp };
  },

  draw(game, sensors) {
    const { ctx, W, H } = this;

    // Arka plan
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0a1929');
    grad.addColorStop(1, '#1e3a5f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Masa yüzeyi (perspektif)
    this._drawTable();

    // File
    this._drawNet();

    // Rakip silüet
    this._drawOpponent(game.opponentPos);

    // Topun gölgesi
    if (game.ball.active) {
      const s = this.project(game.ball.x, 0, game.ball.z);
      ctx.beginPath();
      ctx.ellipse(s.sx, s.sy, s.r * 1.5, s.r * 0.5, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fill();
    }

    // Top
    if (game.ball.active) {
      const p = this.project(game.ball.x, game.ball.y, game.ball.z);
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, p.r, 0, Math.PI * 2);
      ctx.fillStyle = '#ffeb3b';
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Oyuncu raketi (alt kısımda)
    this._drawRacket(sensors.racketPos);
  },

  _drawTable() {
    const { ctx } = this;
    // Köşe noktaları (x: -1..1, z: -1..1)
    const corners = [
      this.project(-1, 0, 1),  // sol-ön
      this.project( 1, 0, 1),  // sağ-ön
      this.project( 1, 0, -1), // sağ-arka
      this.project(-1, 0, -1), // sol-arka
    ];
    ctx.beginPath();
    ctx.moveTo(corners[0].sx, corners[0].sy);
    for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].sx, corners[i].sy);
    ctx.closePath();
    ctx.fillStyle = '#2d5a3d';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Orta çizgi
    const a = this.project(0, 0, 1);
    const b = this.project(0, 0, -1);
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  },

  _drawNet() {
    const { ctx } = this;
    const l = this.project(-1, 0.15, 0);
    const r = this.project( 1, 0.15, 0);
    const lb = this.project(-1, 0, 0);
    const rb = this.project( 1, 0, 0);
    ctx.beginPath();
    ctx.moveTo(l.sx, l.sy);
    ctx.lineTo(r.sx, r.sy);
    ctx.lineTo(rb.sx, rb.sy);
    ctx.lineTo(lb.sx, lb.sy);
    ctx.closePath();
    ctx.fillStyle = 'rgba(200,200,200,0.35)';
    ctx.fill();
    ctx.strokeStyle = '#ccc';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  },

  _drawOpponent(pos) {
    const { ctx } = this;
    const p = this.project(pos, 0, -1.05);
    // Gövde
    ctx.beginPath();
    ctx.arc(p.sx, p.sy - p.r * 8, p.r * 2.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,100,100,0.8)';
    ctx.fill();
    // Kafa
    ctx.beginPath();
    ctx.arc(p.sx, p.sy - p.r * 11, p.r * 1.8, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,150,150,0.9)';
    ctx.fill();
  },

  _drawRacket(pos) {
    const { ctx } = this;
    const p = this.project(pos, 0.3, 1.2);
    ctx.beginPath();
    ctx.ellipse(p.sx, p.sy, p.r * 3, p.r * 4, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(200,50,50,0.9)';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
};