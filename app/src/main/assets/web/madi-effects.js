/* Optional Canvas 2D effects. Anchors are in screen coordinates. */
(function (root, build) {
  const effects = build();
  if (typeof module === 'object') module.exports = effects;
  else root.MadiEffects = effects;
})(globalThis, function () {
  function heat(ctx, { x, y, scale = 1, intensity, time }) {
    if (intensity <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.globalAlpha *= intensity;
    ctx.scale(1, .43);
    const light = ctx.createRadialGradient(0, -3, 0, 0, -3, 27);
    light.addColorStop(0, 'rgba(244,153,62,.48)');
    light.addColorStop(.53, 'rgba(253,177,93,.27)');
    light.addColorStop(1, 'rgba(255,194,123,0)');
    ctx.fillStyle = light;
    ctx.fillRect(-27, -30, 54, 54);
    ctx.restore();

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.lineWidth = 1.25;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#b56732';
    for (let i = 0; i < 3; i++) {
      const life = (time * .86 + i / 3) % 1;
      const dx = 6.5 * (i - 1);
      const dy = -9 - 15 * life;
      ctx.globalAlpha = intensity * .83 * Math.sin(Math.PI * life);
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.bezierCurveTo(dx - 2.7, dy - 2, dx + 3.3, dy - 5, dx + 1.3, dy - 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function gust(ctx, { startX, targetX, y, targetY=y, scale = 1, intensity, time }) {
    if (intensity <= 0) return;
    const direction = Math.sign(targetX - startX) || 1;
    const span = Math.abs(targetX - startX) / scale;
    ctx.save();
    ctx.translate(startX, y);
    ctx.scale(direction * scale, scale);
    const progress = Math.max(0, Math.min(1, (time - .98) / .91));
    const airX = 1 + (span - 3) * progress;
    const rise = (targetY-y)/scale*progress;
    const airY = rise - 13 - 8 * Math.sin(progress * Math.PI);
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#638776';
    ctx.globalAlpha *= intensity * .76;
    ctx.beginPath();
    ctx.moveTo(airX - 9, airY + 1);
    ctx.quadraticCurveTo(airX - 5, airY - 1.5, airX - 1, airY - 1);
    ctx.moveTo(airX + 4, airY - 1.7);
    ctx.quadraticCurveTo(airX + 8, airY - 3.3, airX + 11, airY - 3.7);
    ctx.stroke();

    ctx.translate(8 + (span - 6) * progress, rise + 2 - 13 * Math.sin(progress * Math.PI));
    ctx.rotate(.25 + progress * 2.9);
    ctx.fillStyle = '#a28046';
    ctx.beginPath();
    ctx.moveTo(-3.8, 0);
    ctx.quadraticCurveTo(-.8, -3.2, 4.1, -1.3);
    ctx.quadraticCurveTo(.9, 2.6, -3.8, 0);
    ctx.fill();
    ctx.restore();
  }

  return { heat, gust };
});
