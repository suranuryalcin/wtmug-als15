export const Bot = {
  _cooldown: 0,
  update(dt, ball, game) {
    // Rakip konumunu topa doğru yumuşakça çek
    const target = Math.max(-1, Math.min(1, ball.x));
    game.opponentPos += (target - game.opponentPos) * Math.min(1, dt * 3);

    // Vuruş zamanı
    this._cooldown -= dt;
    if (ball.active && ball.z < -0.6 && ball.z > -1.1 && this._cooldown <= 0) {
      const aligned = Math.abs(game.opponentPos - ball.x) < 0.4;
      if (aligned && Math.random() > 0.15) {
        // %85 isabet
        game.botSwing(0.4 + Math.random() * 0.4,
                      (Math.random() - 0.5) * 0.8);
        this._cooldown = 1.0;
      }
    }
  }
};