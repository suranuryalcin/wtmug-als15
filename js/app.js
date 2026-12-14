// Ekran yönetimi
const screens = {
  menu:   document.getElementById('menu'),
  host:   document.getElementById('host-screen'),
  join:   document.getElementById('join-screen'),
  calib:  document.getElementById('calib-screen'),
  game:   document.getElementById('game-screen'),
  end:    document.getElementById('end-screen'),
};
function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.remove('active'));
  screens[name].classList.add('active');
}

// Toast
function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1800);
}

// Sensör durumu güncelle
function updateSensorStatus() {
  const el = document.getElementById('sensor-status');
  if (Sensors.enabled) el.textContent = '✅ Sensörler aktif';
  else if (Sensors.fallback) el.textContent = '🖱️ Fare/dokunmatik yedek mod';
  else el.textContent = '⏳ Sensör bekleniyor...';
}

// === MENÜ ===
document.getElementById('btn-single').onclick = () => {
  Game.mode = 'single';
  Game.role = 'player';
  showScreen('calib');
};

document.getElementById('btn-host').onclick = async () => {
  Audio.init();
  Game.mode = 'p2p';
  Game.role = 'host';
  const roomId = await P2P.host();
  document.getElementById('room-id-display').textContent = roomId;
  // QR kod
  const qrCanvas = document.getElementById('qr-canvas');
  QRCode.toCanvas(qrCanvas, location.origin + location.pathname + '#join=' + roomId, {
    width: 240, margin: 1, color: { dark: '#0a1929', light: '#fff' }
  });
  showScreen('host');
  P2P.onConnected = () => {
    showScreen('calib');
  };
};

document.getElementById('btn-join').onclick = async () => {
  Audio.init();
  Game.mode = 'p2p';
  Game.role = 'guest';
  showScreen('join');
  // URL hash'ten ID oku
  const hash = location.hash.match(/#join=(.+)/);
  if (hash) {
    document.getElementById('room-input').value = hash[1];
    await connectToRoom(hash[1]);
  } else {
    startQrScan();
  }
};

document.getElementById('btn-join-manual').onclick = async () => {
  const id = document.getElementById('room-input').value.trim();
  if (id) await connectToRoom(id);
};

document.getElementById('btn-cancel-host').onclick = () => {
  P2P.disconnect(); showScreen('menu');
};
document.getElementById('btn-cancel-join').onclick = () => {
  stopQrScan(); P2P.disconnect(); showScreen('menu');
};

async function connectToRoom(roomId) {
  try {
    await P2P.join(roomId);
    P2P.onConnected = () => showScreen('calib');
    // Bağlandıysa bekleme — onConnected tetiklenince ekran değişecek
  } catch (e) {
    toast('Bağlantı başarısız: ' + e.message);
  }
}

// QR tarama
let qrStream = null;
async function startQrScan() {
  const video = document.getElementById('qr-video');
  try {
    qrStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' }
    });
    video.srcObject = qrStream;
    scanFrame();
  } catch (e) {
    toast('Kamera erişimi reddedildi, ID girin.');
  }
}

let scanning = true;
function scanFrame() {
  if (!scanning) return;
  const video = document.getElementById('qr-video');
  if (video.readyState === video.HAVE_ENOUGH_DATA) {
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0);
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(img.data, img.width, img.height);
    if (code) {
      const m = code.data.match(/#join=(.+)/);
      if (m) {
        stopQrScan();
        connectToRoom(m[1]);
        return;
      }
    }
  }
  requestAnimationFrame(scanFrame);
}
function stopQrScan() {
  scanning = false;
  if (qrStream) qrStream.getTracks().forEach(t => t.stop());
  qrStream = null;
}

// === KALİBRASYON ===
document.getElementById('btn-calibrate').onclick = async () => {
  Audio.init();
  const ok = await Sensors.requestPermission();
  if (!ok) {
    toast('Sensör yok — fare/dokunmatik mod');
  }
  Sensors.calibrate();
  startGame();
};

document.getElementById('btn-recalib').onclick = () => {
  Sensors.calibrate();
  toast('Kalibre edildi');
};

// === OYUN BAŞLAT ===
function startGame() {
  showScreen('game');
  Render.init(document.getElementById('game-canvas'));

  if (Sensors.fallback) {
    Sensors.enableMouseFallback(document.getElementById('game-canvas'));
  }

  // Vuruş callback
  Sensors.swingCallback = (data) => {
    if (Game.mode === 'single') {
      Game.playerSwing(data);
    } else {
      // P2P: rakibe gönder
      P2P.send({ type: 'swing', data });
      Game.playerSwing(data);
    }
  };

  // Skor & event dinle
  Game.onScore = (score, msg) => {
    document.getElementById('score-you').textContent = score.you;
    document.getElementById('score-opp').textContent = score.opp;
    toast(msg);
  };

  Game.onMessage = (msg) => {
    if (Game.mode === 'p2p' && Game.role === 'host') {
      // Host, P2P'de rakibe forward eder (top hareketleri)
      if (['hit', 'serve'].includes(msg.type)) P2P.send(msg);
    }
  };

  // P2P veri dinle
  P2P.onData = (data) => {
    if (data.type === 'swing') {
      Game.playerSwing(data.data); // guest'in vuruşu host'a ulaştı
    } else if (data.type === 'hit') {
      // Rakibin vuruşu — topu karşı tarafa gönder
      Object.assign(Game.ball, {
        x: -data.data.x, z: -data.data.z, y: 0.1,
        vx: -data.data.vx, vy: data.data.vy, vz: -data.data.vz,
        active: true
      });
      Audio.playHit(data.data.strength);
    }
  };

  Game.reset();
  requestAnimationFrame(loop);
}

let lastT = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000) || 0.016;
  lastT = t;

  if (Game.state === 'playing') {
    Game.update(dt);
  }

  Render.draw(Game, Sensors);

  // Gösterge güncelle
  const bar = document.getElementById('racket-bar');
  bar.style.left = ((Sensors.racketPos + 1) * 50) + '%';
  document.getElementById('tilt-info').textContent =
    `Eğim: ${Sensors.tilt.x.toFixed(2)} / ${Sensors.tilt.y.toFixed(2)}`;

  requestAnimationFrame(loop);
}

// === MAÇ SONU ===
document.getElementById('btn-replay').onclick = () => {
  showScreen('calib');
};
document.getElementById('btn-menu').onclick = () => {
  P2P.disconnect();
  Game.state = 'idle';
  showScreen('menu');
};

// === URL hash ile doğrudan katılma ===
if (location.hash.startsWith('#join=')) {
  setTimeout(() => {
    Game.mode = 'p2p';
    Game.role = 'guest';
    document.getElementById('btn-join').click();
  }, 500);
}

// Service Worker kayıt
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js');
}

// Periyodik sensör durumu
setInterval(updateSensorStatus, 1000);