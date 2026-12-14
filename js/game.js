export const Sensors = {
  enabled: false,
  fallback: false,
  calibrated: false,

  // Kalibrasyon ofsetleri
  offset: { alpha: 0, beta: 0, gamma: 0 },
  baseline: { beta: 0, gamma: 0 },

  // Anlık ham değerler
  raw: { beta: 0, gamma: 0, alpha: 0 },
  // Kalibre edilmiş değerler
  tilt: { x: 0, y: 0 }, // x: sağ-sol, y: öne-geri
  forwardAccel: 0,      // öne itme ivmesi
  lastMotionTime: 0,

  // Raket konumu (-1 sol .. +1 sağ)
  racketPos: 0,

  async requestPermission() {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' &&
          typeof DeviceOrientationEvent.requestPermission === 'function') {
        const p1 = await DeviceOrientationEvent.requestPermission();
        const p2 = await DeviceMotionEvent.requestPermission();
        if (p1 !== 'granted' || p2 !== 'granted') {
          this.fallback = true;
          return false;
        }
      }
      this._attach();
      this.enabled = true;
      return true;
    } catch (e) {
      console.warn('Sensör izni alınamadı, fare fallback aktif:', e);
      this.fallback = true;
      return false;
    }
  },

  _attach() {
    window.addEventListener('deviceorientation', (e) => {
      this.raw.alpha = e.alpha || 0;
      this.raw.beta  = e.beta  || 0;
      this.raw.gamma = e.gamma || 0;
      this._updateTilt();
    }, true);

    window.addEventListener('devicemotion', (e) => {
      const acc = e.accelerationIncludingGravity || e.acceleration;
      if (!acc) return;
      // Öne doğru ivme (yaklaşık z ekseni üzerinden)
      const now = performance.now();
      const dt = (now - this.lastMotionTime) / 1000 || 0.016;
      this.lastMotionTime = now;
      this.forwardAccel = (acc.z || 0);
      this._detectSwing();
    }, true);
  },

  _updateTilt() {
    // Ekran yatay (landscape) — beta'yı sağ-sol, gamma'yı öne-geri eşle
    const beta  = this.raw.beta  - this.baseline.beta;
    const gamma = this.raw.gamma - this.baseline.gamma;

    // -1..+1 aralığına sıkıştır
    let x = Math.max(-1, Math.min(1, beta  / 45));
    let y = Math.max(-1, Math.min(1, gamma / 45));
    this.tilt.x = x;
    this.tilt.y = y;

    // Raket konumu — merkeze çekme YOK, serbestçe kayar
    // 1.5 çarpanı genişletir, kullanıcı uçlara gidebilir
    this.racketPos = Math.max(-1, Math.min(1, x * 1.6));
  },

  // Öne itme (swing) tespiti
  swingCallback: null,
  SWING_THRESHOLD: 12,   // m/s²
  _lastSwingTime: 0,
  _detectSwing() {
    const now = performance.now();
    // Sadece öne itme (negatif z genelde öne) ve eşik üstü
    if (this.forwardAccel < -this.SWING_THRESHOLD &&
        now - this._lastSwingTime > 400) {
      this._lastSwingTime = now;
      if (this.swingCallback) {
        this.swingCallback({
          strength: Math.min(1, Math.abs(this.forwardAccel) / 30),
          angleX: this.tilt.x,
          angleY: this.tilt.y,
          timestamp: now
        });
      }
    }
  },

  calibrate() {
    this.baseline.beta  = this.raw.beta;
    this.baseline.gamma = this.raw.gamma;
    this.racketPos = 0;
    this.tilt.x = 0;
    this.tilt.y = 0;
    this.calibrated = true;
  },

  // Masaüstü fallback — fare
  enableMouseFallback(canvas) {
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width; // 0..1
      this.racketPos = Math.max(-1, Math.min(1, (nx * 2 - 1) * 1.4));
      this.tilt.x = this.racketPos;
    });
    canvas.addEventListener('click', () => {
      if (this.swingCallback) {
        this.swingCallback({
          strength: 0.7, angleX: this.tilt.x, angleY: 0,
          timestamp: performance.now()
        });
      }
    });
    canvas.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      const rect = canvas.getBoundingClientRect();
      const nx = (t.clientX - rect.left) / rect.width;
      this.racketPos = Math.max(-1, Math.min(1, (nx * 2 - 1) * 1.4));
      this.tilt.x = this.racketPos;
    }, { passive: true });
    canvas.addEventListener('touchend', () => {
      if (this.swingCallback) {
        this.swingCallback({
          strength: 0.7, angleX: this.tilt.x, angleY: 0,
          timestamp: performance.now()
        });
      }
    });
    this.fallback = true;
  }
};