/* Canvas 2D rig. Coordinate (0, 0) is between the feet at ground level. */
(function (root, build) {
  const rig = build();
  if (typeof module === 'object') module.exports = rig;
  else root.MadiRig = rig;
})(globalThis, function () {
  const files = Object.freeze({
    madiCore:'assets/forest/species/madi/core.png',madiEyes:'assets/forest/species/madi/eyes.png',
    madiLeaf:'assets/forest/species/madi/leaf.png',madiFoot:'assets/forest/species/madi/foot.png',
    madiArm:'assets/forest/species/madi/arm.png',madiStone:'assets/forest/species/madi/stone.png',
    madiBackSeat:'assets/forest/species/madi/backSeat.png',madiTucked:'assets/forest/species/madi/tucked.png'
  });
  const mapped = new WeakMap();
  function artFor(assets) {
    if (!assets.madiCore || !assets.madiEyes || !assets.madiLeaf || !assets.madiFoot || !assets.madiArm) return null;
    let art = mapped.get(assets);
    if (!art) {
      art = {core:assets.madiCore,eyes:assets.madiEyes,leaf:assets.madiLeaf,foot:assets.madiFoot,
        arm:assets.madiArm,stone:assets.madiStone,backSeat:assets.madiBackSeat,tucked:assets.madiTucked};
      mapped.set(assets,art);
    }
    return art;
  }
  const Leaf=typeof module==='object'?require('./leaf-state.js'):globalThis.ForestLeafState;
  const layers = {
    tucked: { w:72,h:51,u:32/72,v:48/51,x:0,y:0 },
    backSeat: { w: 67, h: 42.5, u: .5, v: .993, x: 0, y: 0 },
    core: { w: 68, h: 57, u: .5, v: 52 / 57, x: 0, y: 0 },
    body: { w: 44, h: 19, u: .52, v: .91, x: 0, y: -2.4 },
    eyes: { w: 8.3, h: 4.6, u: .5, v: .5, x: -2.3, y: -8 },
    leaf: { w: 68, h: 28, u: .40, v: .77, x: -2.3, y: -11.8 },
    foot: { w: 8.8, h: 7.6, u: .5, v: 1, x: 0, y: 0 },
    arm: { w: 17, h: 7.4, u: .29, v: .53, x: 13, y: -4.7 },
    stone: { w: 11.5, h: 8, u: .5, v: .5, x: 0, y: 0 }
  };
  const coreAtlas = {
    shell: { x: 0, y: 0, w: 340, h: 285 },
    body: { x: 0, y: 285, w: 220, h: 95 }
  };
  const durations = Object.freeze({ idle: 2, walk: 1, warmth: 4, wind: 4 });
  const walkSpeed = 20;
  const mix = (a, b, t) => a + (b - a) * t;

  function rise(t, start, end) {
    const progress = Math.max(0, Math.min(1, (t - start) / (end - start)));
    return progress * progress * (3 - 2 * progress);
  }

  function beat(t, start, peak, release, end) {
    return rise(t, start, peak) * (1 - rise(t, release, end));
  }

  function gait(phase) {
    // Each foot swings for half a cycle and matches world displacement during stance.
    const reach = walkSpeed / 4;
    if (phase < .5) {
      const swing = phase * 2;
      return { x: mix(-reach, reach, rise(swing, 0, 1)), y: -2.8 * Math.sin(Math.PI * swing) };
    }
    return { x: mix(reach, -reach, (phase - .5) * 2), y: 0 };
  }

  function poseAt(clip, seconds, reduced = false) {
    if (!Object.prototype.hasOwnProperty.call(durations, clip) || !Number.isFinite(seconds)) {
      throw new RangeError('Unknown clip or invalid time');
    }
    const duration = durations[clip];
    const t = ((seconds % duration) + duration) % duration;
    const time = reduced ? { idle: 0, walk: 0, warmth: 2.05, wind: 1.35 }[clip] : t;
    const pose = {
      t, bodyY: 0, bodyX: 0, tilt: 0, leaf: 0, reveal: 0,
      left: { x: 0, y: 0 }, right: { x: 0, y: 0 },
      stoneTravel: 0, stoneAlpha: 0, glow: 0, friendWarm: 0, breeze: 0, friendWind: 0,
      reach: 0, blink: 1
    };
    if (clip === 'idle') {
      pose.bodyY = .25 * (1 - Math.cos(time * Math.PI));
      pose.blink = 1 - .82 * beat(time, 1.67, 1.76, 1.79, 1.87);
    }
    if (clip === 'walk') pose.reveal = 1;
    if (clip === 'walk' && !reduced) {
      pose.left = gait((time + .5) % 1);
      pose.right = gait(time);
      pose.bodyY = -.75 * Math.abs(Math.sin(time * 2 * Math.PI));
      pose.tilt = .024 * Math.sin(time * 2 * Math.PI);
    }
    if (clip === 'warmth') {
      pose.reveal = .88 * beat(time, .15, .60, 1.90, 3.22);
      pose.reach = beat(time, .32, .77, .85, 1.22);
      pose.bodyX = -1.5 * pose.reach;
      pose.bodyY = 1.45 * pose.reach + .65 * beat(time, 1.28, 1.8, 3.05, 3.57);
      pose.tilt = -.045 * pose.reach;
      pose.stoneTravel = rise(time, .76, 1.44);
      pose.stoneAlpha = beat(time, .32, .56, 3.39, 3.76);
      pose.glow = beat(time, 1.44, 1.75, 3.02, 3.68);
      pose.friendWarm = beat(time, 1.44, 1.92, 3.02, 3.68);
    }
    if (clip === 'wind') {
      const first = beat(time, .075, .20, .215, .36);
      const second = beat(time, .40, .54, .57, .74);
      const lift = beat(time, .77, .90, .94, 1.08);
      const final = beat(time, .96, 1.10, 1.17, 1.34);
      pose.leaf = -.68 * first - .84 * second + 1.2 * lift - .66 * final;
      pose.breeze = beat(time, .98, 1.24, 1.43, 2.08);
      pose.reveal = .46 * beat(time, .75, 1.07, 1.56, 2.25);
      pose.friendWind = beat(time, 1.14, 1.44, 1.62, 2.26);
      pose.bodyY = .27 * first + .38 * second - .51 * lift + .52 * final;
      pose.tilt = -.027 * final;
    }
    return pose;
  }

  function paint(ctx, image, layer) {
    ctx.drawImage(image, layer.x - layer.u * layer.w, layer.y - layer.v * layer.h, layer.w, layer.h);
  }

  function paintFrame(ctx, atlas, frame, part) {
    ctx.drawImage(atlas, frame.x, frame.y, frame.w, frame.h,
      part.x - part.u * part.w, part.y - part.v * part.h, part.w, part.h);
  }

  function drawFoot(ctx, art, direction, foot, reveal) {
    ctx.save();
    ctx.translate((direction * 9 + foot.x) * reveal, 1.3 + foot.y * reveal - 7.8 * (1 - reveal));
    ctx.scale(direction, 1);
    paint(ctx, art.foot, layers.foot);
    ctx.restore();
  }

  function drawLeaf(ctx, image, amount, tuck, state) {
    const part = layers.leaf;
    ctx.save();
    ctx.translate(part.x, part.y + tuck * 5.6 - 1.55 * amount);
    ctx.rotate(-.13 * amount);
    Leaf.draw(ctx,image,'madiLeaf',state,-part.u*part.w,-part.v*part.h,part.w,part.h);
    ctx.restore();
  }

  function draw(ctx, art, pose, { x = 0, y = 0, scale = 1, flip = false, leafState = 0, bodyCover } = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -scale : scale, scale);
    const reveal = pose.reveal;
    const tuck = 1 - reveal;
    if (reveal > 0) {
      drawFoot(ctx, art, -1, pose.left, reveal);
      drawFoot(ctx, art, 1, pose.right, reveal);
    }

    ctx.translate(pose.bodyX, pose.bodyY);
    ctx.rotate(pose.tilt);
    if (pose.reach > 0) {
      const { x: jointX, y: jointY, ...arm } = layers.arm;
      ctx.save();
      // The face points left in source art. Reach from that side toward the stone.
      ctx.scale(-1,1);
      ctx.translate(jointX, jointY);
      ctx.rotate(pose.armAngle ?? (.62 - .49 * pose.reach));
      ctx.scale(.43 + .57 * pose.reach, 1);
      paint(ctx, art.arm, { ...arm, x: 0, y: 0 });
      ctx.restore();
    }
    const cached=art.tucked&&!reveal&&!pose.leaf&&!leafState&&!bodyCover&&!ctx.onLeafTear;
    if(cached)paint(ctx,art.tucked,layers.tucked);
    else {
      paintFrame(ctx, art.core, coreAtlas.shell, { ...layers.core, y: 4.9 * tuck });
      const body = layers.body;
      paintFrame(ctx, art.core, coreAtlas.body, {
        ...body, x: -2.8 * tuck, y: body.y + 1.3 * tuck,
        w: mix(21, body.w, reveal), h: mix(12, body.h, reveal)
      });
      bodyCover?.(ctx);
    }
    const eyes = layers.eyes;
    paint(ctx, art.eyes, {
      ...eyes, x: eyes.x + (pose.gaze ?? 0), y: mix(-4.8, eyes.y, reveal),
      h: mix(3.5, eyes.h, reveal) * pose.blink
    });
    if(!cached)drawLeaf(ctx, art.leaf, pose.leaf, tuck, leafState);
    ctx.restore();
  }

  function drawBack(ctx, art, { x = 0, y = 0, scale = 1, settle = 1, sway = 0, flip = false } = {}) {
    const seat = layers.backSeat;
    const lift = 1 - settle;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -scale : scale, scale);
    ctx.rotate(sway);
    paint(ctx, art.backSeat, { ...seat, w: seat.w * (1 - lift * .035), h: seat.h * (1 + lift * .095) });
    ctx.restore();
  }

  // The art reaches the friend at 1.44 s; the engine commits on tick two.
  const castPhase = t => t<=2?t*.72:1.44+(t-2)*1.28;

  function stonePosition(pose, { x = 0, y = 0, scale = 1, flip = false, contact, contactY } = {}) {
    const direction = flip ? -1 : 1;
    const start = x + direction * 28 * scale;
    return { x: mix(start, contact ?? x + direction * 68 * scale, pose.stoneTravel), y: mix(y, contactY ?? y, pose.stoneTravel)+scale };
  }

  function drawStone(ctx, art, pose, options = {}) {
    if (pose.stoneAlpha <= 0) return;
    const { x, y } = stonePosition(pose, options);
    ctx.save();
    ctx.translate(x, y);
    const scale = options.scale ?? 1;
    ctx.scale(scale, scale);
    const rotation = (options.flip ? -1 : 1) * pose.stoneTravel * Math.PI * 2;
    const stone = layers.stone;
    const radius = Math.hypot(stone.w * Math.sin(rotation), stone.h * Math.cos(rotation)) / 2;
    ctx.translate(0, -radius);
    ctx.rotate(rotation);
    ctx.globalAlpha *= pose.stoneAlpha;
    paint(ctx, art.stone, stone);
    ctx.restore();
  }

  return { files, artFor, layers, coreAtlas, walkSpeed, durations, poseAt, draw, drawBack, castPhase, stonePosition, drawStone };
});
