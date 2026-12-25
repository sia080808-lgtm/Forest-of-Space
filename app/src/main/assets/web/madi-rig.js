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
      // Resolve baked layers at draw time. A view can outlive its first
      // provisional images and the tucked poses need not load on entry.
      art = {ink:assets.coatInk,eyes:assets.madiEyes,stone:assets.madiStone,
        get core(){return assets.madiCore;},get leaf(){return assets.madiLeaf;},
        get arm(){return assets.madiArm;},get foot(){return assets.madiFoot;},
        get backSeat(){return assets.madiBackSeat;},get tucked(){return assets.madiTucked;}};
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
  const shellCrop = [coreAtlas.shell.x,coreAtlas.shell.y,coreAtlas.shell.w,coreAtlas.shell.h];
  const paleSprites = new WeakMap();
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
      stoneTravel: 0, stoneAlpha: 0, breeze: 0, friendWind: 0,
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

  // The baked poses contain both the foliage and the brown body, including the feet in backSeat.
  // Above each contact seam the art is all foliage; along the seam its olive palette separates it from the body.
  function paleArt(image, leafAbove, crop = null) {
    let canvas = paleSprites.get(image);
    if (canvas) return canvas;
    const source = crop ?? [0,0,image.width,image.height];
    const width = source[2], height = source[3];
    canvas = typeof document === 'undefined' ? require('@napi-rs/canvas').createCanvas(width,height) : document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const c = canvas.getContext('2d');
    c.drawImage(image,...source,0,0,width,height);
    const original = c.getImageData(0,0,width,height);
    c.clearRect(0,0,width,height);
    c.drawImage(Leaf.texture(image,'madiBakedLeaf',Leaf.PALE,crop),0,0,width,height);
    const pale = c.getImageData(0,0,width,height).data, pixels = original.data;
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i += 4) {
        if (!pixels[i+3]) continue;
        const leaf = y < height * leafAbove ? 1 : Math.min(1,Math.max(0,(pixels[i+1]-pixels[i+2]-32)/12));
        for (let channel = 0; channel < 3; channel++) {
          const j = i + channel;
          pixels[j] = mix(pixels[j],pale[j],leaf);
        }
      }
    }
    c.putImageData(original,0,0);
    paleSprites.set(image,canvas);
    return canvas;
  }

  function drawShell(ctx, image, tuck, state) {
    const part = { ...layers.core, y: 4.9 * tuck };
    if (state & Leaf.DRY) {
      const contact = .64, height = part.h * .76;
      part.y += (contact - part.v) * (part.h - height);
      part.h = height;
    }
    if (state & Leaf.PALE) paint(ctx,paleArt(image,1,shellCrop),part);
    else paintFrame(ctx,image,coreAtlas.shell,part);
  }

  function drawFoot(ctx, art, direction, foot, reveal) {
    ctx.save();
    ctx.translate((direction * 9 + foot.x) * reveal, 1.3 + foot.y * reveal - 7.8 * (1 - reveal));
    ctx.scale(direction, 1);
    paint(ctx, art.foot, layers.foot);
    ctx.restore();
  }

  function drawLeaf(ctx, image, amount, tuck, state, snow) {
    const part = layers.leaf;
    ctx.save();
    ctx.translate(part.x, part.y + tuck * 5.6 - 1.55 * amount);
    ctx.rotate(-.13 * amount);
    const x=-part.u*part.w,y=-part.v*part.h;
    if(state===Leaf.PALE){
      const leaf=paleArt(image,1);ctx.drawImage(leaf,x,y,part.w,part.h);
      if(snow>0)(typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects).leafSnow(ctx,leaf,snow,x,y,part.w,part.h);
    }else Leaf.draw(ctx,image,'madiLeaf',state,x,y,part.w,part.h,snow);
    ctx.restore();
  }

  function draw(ctx, art, pose, { x = 0, y = 0, scale = 1, flip = false, leafState = 0, snow = 0, bodyCover, tap } = {}) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -scale : scale, scale);
    const reveal = pose.reveal;
    const tuck = 1 - reveal;
    if (reveal > 0) {
      for(const [side,foot] of [[-1,pose.left],[1,pose.right]]){
        ctx.save();
        const fx=(side*9+foot.x)*reveal,fy=1.3+foot.y*reveal-7.8*(1-reveal);
        tap?.(ctx,side,fx,fy,fy-6.2*reveal);
        drawFoot(ctx,art,side,foot,reveal);ctx.restore();
      }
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
    const cached=art.tucked&&!reveal&&!pose.leaf&&!(leafState&~(Leaf.PALE|Leaf.RICH))&&!bodyCover&&!ctx.onLeafTear&&!(snow>0);
    if(cached){
      const tucked=leafState&Leaf.PALE?paleArt(art.tucked,.70):art.tucked;
      paint(ctx,Leaf.texture(tucked,'madiTuckedLeaf',leafState&Leaf.RICH),layers.tucked);
    }
    else {
      drawShell(ctx, art.core, tuck, leafState);
      const body = layers.body;
      paintFrame(ctx, art.core, coreAtlas.body, {
        ...body, x: -2.8 * tuck, y: body.y + 1.3 * tuck,
        w: mix(21, body.w, reveal), h: mix(12, body.h, reveal)
      });
      bodyCover?.(ctx,reveal);
    }
    const eyes = layers.eyes;
    if(pose.warmSmile){
      const y=mix(-4.8,eyes.y,reveal);
      ctx.strokeStyle=art.ink||'#f3e8ce';ctx.lineWidth=.68;ctx.lineCap='round';
      for(const side of [-1,1]){
        const x=eyes.x+(pose.gaze??0)+side*2.55;
        ctx.beginPath();ctx.moveTo(x-.87,y);ctx.quadraticCurveTo(x,y-1.25,x+.87,y);ctx.stroke();
      }
    }else paint(ctx, art.eyes, {
      ...eyes, x: eyes.x + (pose.gaze ?? 0), y: mix(-4.8, eyes.y, reveal),
      h: mix(3.5, eyes.h, reveal) * pose.blink
    });
    if(!cached)drawLeaf(ctx, art.leaf, pose.leaf, tuck, leafState, snow);
    ctx.restore();
  }

  const backSnowCaps=new WeakMap();
  function drawBack(ctx, art, { x = 0, y = 0, scale = 1, settle = 1, sway = 0, flip = false, leafState = 0, snow = 0 } = {}) {
    if (!art.backSeat) return;
    const seat = layers.backSeat;
    const lift = 1 - settle;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(flip ? -scale : scale, scale);
    ctx.rotate(sway);
    const part = { ...seat, w: seat.w * (1 - lift * .035), h: seat.h * (1 + lift * .095) };
    const dyed = leafState & Leaf.PALE ? paleArt(art.backSeat,.80) : art.backSeat;
    const image = Leaf.texture(dyed,'madiBackLeaf',leafState&(Leaf.TORN|Leaf.RICH));
    if (leafState & Leaf.DRY) {
      // Everything below this seam stays in place, including the lower leaf lip and the feet.
      const {width,height} = image, seam = Math.floor(height * .76);
      const left = -part.u * part.w, top = -part.v * part.h, crown = part.h * seam / height;
      ctx.drawImage(image,0,0,width,seam,left,top+crown*.24,part.w,crown*.76);
      ctx.drawImage(image,0,seam,width,height-seam,left,top+crown,part.w,part.h-crown);
    } else paint(ctx,image,part);
    if(snow>.008){
      const E=typeof module==='object'?require('./world-effects.js'):globalThis.ForestEffects;
      const height=Math.floor(image.height*.70),dry=!!(leafState&Leaf.DRY);
      let cap=backSnowCaps.get(image);
      if(!cap){cap=E.canvas(image.width,height);cap.getContext('2d').drawImage(image,0,0);backSnowCaps.set(image,cap);}
      const top=-part.v*part.h+(dry?part.h*Math.floor(image.height*.76)/image.height*.24:0);
      E.leafSnow(ctx,cap,snow,-part.u*part.w,top,part.w,part.h*height/image.height*(dry?.76:1));
    }
    ctx.restore();
  }

  // The art reaches the friend at 1.44 s; the engine commits on tick two.
  const castPhase = t => t<=2?t*.72:1.44+(t-2)*1.28;

  function stonePosition(pose, { x = 0, y = 0, scale = 1, flip = false, contact, contactY } = {}) {
    const direction = flip ? -1 : 1;
    const start = x + direction * 28 * scale;
    return { x: mix(start, contact ?? x + direction * 68 * scale, pose.stoneTravel), y: mix(y, contactY ?? y, pose.stoneTravel)+scale };
  }

  function drawGroundStone(ctx, art, {x,y,scale=1,alpha=1,rotation=0}) {
    const stone = layers.stone;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(scale,scale);
    const radius = rotation ? Math.hypot(stone.w*Math.sin(rotation),stone.h*Math.cos(rotation))/2 : stone.h/2;
    ctx.translate(0,-radius);
    if(rotation)ctx.rotate(rotation);
    ctx.globalAlpha *= alpha;
    paint(ctx,art.stone,stone);
    ctx.restore();
  }

  function drawStone(ctx, art, pose, options = {}) {
    if (pose.stoneAlpha <= 0) return;
    const rotation = (options.flip ? -1 : 1) * pose.stoneTravel * Math.PI * 2;
    drawGroundStone(ctx,art,{...stonePosition(pose,options),scale:options.scale,alpha:pose.stoneAlpha,rotation});
  }

  return { files, artFor, layers, coreAtlas, walkSpeed, durations, poseAt, draw, drawBack, castPhase, stonePosition, drawStone, drawGroundStone };
});
