/* Adapter for the world renderer's action and context names. Coordinates share MadiRig's foot anchor. */
(function (root, build) {
  const rig = typeof module === 'object' ? require('./madi-rig.js') : root.MadiRig;
  const motion = build(rig);
  if (typeof module === 'object') module.exports = motion;
  else root.MadiMotion = motion;
})(globalThis, function (rig) {
  'use strict';
  const catalog = Object.freeze({
    idle: [2, '웅크려 대기'], slow: [1.35, '천천히 걷기'], walk: [1, '걷기'],
    hurry: [.78, '서두르기'], run: [.64, '달리기'], stop: [.6, '멈추고 웅크리기'],
    duck: [1, '잎 아래 숙여 걷기'], step: [1, '턱 넘기'], avoid: [1, '옆으로 비키기'],
    held: [1.25, '들어 올렸을 때'], land: [.8, '착지'],
    rest: [2, '앉아 쉬기'], sleep: [3, '잠들기'], wake: [1.6, '깨어나기'],
    moss: [2.5, '이끼에 포옥'], photo: [2.4, '광합성'], bask: [2.5, '햇살 바위에서 볕 쬐기'],
    shelterEnter: [1.4, '쉼터·바위틈 들어가기'], shelterExit: [1.4, '쉼터·바위틈에서 나오기'],
    drink: [1.6, '물 마시기'], splash: [1.25, '물장구'], groom: [2.4, '자기 잎 정돈'],
    feed: [1.8, '낙엽더미 먹기'], litter: [1.8, '낙엽 놀이'], carry: [1, '낙엽 들고 걷기'],
    passleaf: [1.6, '낙엽 건네기'], receive: [1.8, '물방울 받기'],
    swimEnter: [1.45, '입수'], swim: [.9, '헤엄치기'], swimExit: [1.65, '출수와 물 털기'],
    ride: [2, '연잎·배에 앉기'], rideHop: [1.05, '연잎·배에 오르내리기'], ridePaddle: [1.4, '연잎에서 물 휘젓기'],
    shelfFront: [1.8, '돌선반 앞모습 앉기'], shelfBack: [1.8, '돌선반 뒷모습 앉기'],
    shelfBackGreet: [1.8, '돌선반 뒤에서 옆자리 인사'], perch: [1.8, '나무 이끼 방석에 앉기'],
    follow: [1.08, '친구와 나란히 걷기'], dance: [1.6, '친구와 춤추기'], chat: [2.2, '옆자리에서 수다'],
    watch: [2, '호숫가 바라보기'], sniff: [1.8, '코앞 살피기'], peek: [1.9, '잎 아래 빼꼼'],
    greet: [1.7, '작은 인사'], startle: [1.6, '놀라 쏙 숨기'], slip: [1.4, '빙판에서 미끄러지기'],
    rainLook: [2.1, '빗방울 흘려 보내기'], fold: [1.2, '바람에 잎 접기'], itch: [1.35, '가려워 잎 떨기'],
    warmth: [4, '온기 건네기'], wind: [4, '산들바람 보내기']
  });
  const aliases = Object.freeze({
    nightrest: 'sleep', rainlook: 'rainLook', escort: 'follow', look: 'peek',
    hoodpeek: 'peek', hoodfit: 'groom', hoodnod: 'greet', hooddoze: 'sleep',
    PE01: 'peek', PE02: 'follow', PE03: 'shelfFront', PE04: 'greet', PE05: 'groom', PE06: 'greet'
  });
  const travel = new Set(['slow','walk','hurry','run','duck','step','avoid','carry','follow']);
  const clamp = n => Math.max(0, Math.min(1, n));
  const ease = n => { n=clamp(n); return n*n*(3-2*n); };
  const window = (t,a,b) => ease((t-a)/(b-a));
  const beat = (t,a,b,c,d) => window(t,a,b)*(1-window(t,c,d));
  const wave = (q, count=1) => Math.sin(q * count * Math.PI * 2);
  const canonical = kind => aliases[kind] || kind;
  const starts = new Set(['stop','held','land','wake','shelterEnter','shelterExit',
    'swimEnter','swimExit','rideHop','shelfFront','shelfBack','shelfBackGreet','perch',
    'peek','greet','startle','slip','fold','itch']);

  function resolve(kind, context = {}) {
    if (context.shelfBack) return context.greeting ? 'shelfBackGreet' : 'shelfBack';
    if (context.shelfFront) return 'shelfFront';
    if (context.swim) return ({ entry:'swimEnter', exit:'swimExit', recovery:'swimExit' })[context.swim] || 'swim';
    if (context.ride) return ({ hop:'rideHop', paddle:'ridePaddle' })[context.ride] || 'ride';
    if (context.shelterPhase === 'entering') return 'shelterEnter';
    if (context.shelterPhase === 'exiting') return 'shelterExit';
    if (context.shelterPhase === 'restingInside') return 'sleep';
    if (context.perch) return 'perch';
    if (context.skill === 'warmth' || context.skill === 'wind') return context.skill;
    if (context.reaction) return canonical(context.reaction);
    if (context.feeding) return 'feed';
    if (context.carryingLeaf && travel.has(kind)) return 'carry';
    if (context.friendship && ['walk','dance','chat','watch'].includes(context.friendship)) {
      return context.friendship === 'walk' ? 'follow' : context.friendship;
    }
    return canonical(kind);
  }

  function poseAt(kind, seconds, { reduced = false, progress, expression } = {}) {
    const clip = canonical(kind);
    if (!Object.prototype.hasOwnProperty.call(catalog, clip) || !Number.isFinite(seconds)) {
      throw new RangeError('Unknown Madi motion or invalid time: ' + clip);
    }
    const [length] = catalog[clip];
    const phase = starts.has(clip) ? clamp(seconds / length) : ((seconds / length % 1) + 1) % 1;
    const q = reduced ? reducedPhase(clip) : phase;
    const gait = travel.has(clip);
    const base = rig.poseAt(gait ? 'walk' : clip === 'warmth' || clip === 'wind' ? clip : 'idle',
      gait ? q : seconds, reduced);
    const p = {...base, rootX:0, rootY:0, squash:1, seated:0, sway:0, rear:false};
    const pulse = (a,b,c,d) => beat(q,a,b,c,d);
    if (gait) {
      const speed = {slow:.68,hurry:1.06,run:1.13,duck:.72,avoid:.85}[clip] ?? 1;
      p.reveal = clip === 'duck' ? .63 : 1;
      p.left = {x:p.left.x*speed,y:p.left.y*speed};
      p.right = {x:p.right.x*speed,y:p.right.y*speed};
      const step = reduced ? 0 : Math.abs(wave(q));
      p.rootY = (clip === 'step' ? -3 : clip === 'run' ? -1.3 : 0)*step;
      p.rootX = clip === 'avoid' && !reduced ? wave(q)*1.5 : 0;
      p.squash = clip === 'duck' ? .93 : 1;
      p.tilt *= speed;
    }
    if (['rest','sleep','moss','bask','ride','perch','shelfFront','shelfBack','shelfBackGreet'].includes(clip)) {
      p.seated = progress == null ? (starts.has(clip) ? ease(q*2.6) : 1) : ease(progress);
      p.reveal = (1-p.seated)*.56;
      p.blink = clip === 'shelfFront' || clip === 'ride' ? base.blink : .22;
      p.squash = 1-.045*p.seated;
      p.rootY = clip === 'moss' || clip === 'perch' ? 1.7*p.seated : 0;
      p.rear = clip === 'shelfBack' || clip === 'shelfBackGreet';
      p.sway = clip === 'shelfBackGreet' ? .057*pulse(.23,.4,.48,.72) : 0;
    }

    switch (clip) {
      case 'idle': case 'slow': case 'walk': case 'hurry': case 'run':
      case 'duck': case 'step': case 'avoid': case 'ride': case 'perch':
      case 'shelfFront': case 'shelfBack': case 'shelfBackGreet': case 'follow':
      case 'rest': case 'sleep': case 'moss': case 'bask': case 'warmth': case 'wind':
        break;
      case 'stop':
        p.reveal = 1-ease(q);
        p.bodyY = .65*pulse(.20,.44,.55,1);
        break;
      case 'held':
        p.reveal = .53;
        p.tilt = reduced ? 0 : .09*wave(q,3)*pulse(.05,.25,.62,.96);
        p.left = {x:0,y:-Math.max(0,wave(q,3))*1.6};
        p.right = {x:0,y:-Math.max(0,-wave(q,3))*1.6};
        break;
      case 'land':
        p.reveal = .66*(1-ease(q));
        p.squash = 1-.1*pulse(0,.18,.32,.75);
        break;
      case 'wake':
        p.reveal = .64*ease(q);
        p.blink = .20+.8*ease(q*2);
        break;
      case 'photo':
        p.reveal = .22;
        p.leaf = .40+.19*wave(q);
        p.squash = 1+.024*wave(q);
        break;
      case 'shelterEnter': case 'shelterExit': {
        const enter = clip === 'shelterEnter' ? q : 1-q;
        p.reveal = .84*(1-ease(enter));
        p.squash = 1-.075*ease(enter);
        p.tilt = -.045*pulse(.0,.28,.5,.95);
        break;
      }
      case 'drink':
        p.reveal = .42;
        p.tilt = .09+.055*wave(q);
        p.leaf = -.31;
        p.blink = .69;
        break;
      case 'splash':
        p.reveal = .68;
        p.left = {x:-.6,y:-Math.max(0,wave(q,2))*2.3};
        p.right = {x:1,y:-Math.max(0,-wave(q,2))*2.3};
        p.rootY = -Math.abs(wave(q,2))*.6;
        break;
      case 'groom': case 'itch': {
        const shake = wave(q,4)*pulse(.03,.28,.65,1);
        p.reveal = clip==='itch' ? .17 : .63;
        p.tilt = .045*shake;
        p.leaf = .46*shake;
        if (clip==='groom') {
          p.reach = .52*pulse(.10,.36,.61,.91);
          p.armAngle = -.76;
        }
        break;
      }
      case 'feed':
        p.reveal = .40;
        p.tilt = .09+Math.max(0,wave(q,2))*.047;
        p.blink = .66;
        break;
      case 'litter':
        p.reveal = .74;
        p.rootY = -2.8*pulse(.0,.3,.44,.75);
        p.leaf = .35*pulse(.10,.32,.58,.89);
        break;
      case 'carry':
        p.leaf = .16;
        p.reach = .65;
        break;
      case 'passleaf':
        p.reveal = .74;
        p.reach = .79*pulse(.04,.29,.59,.94);
        break;
      case 'receive':
        p.reveal = .30;
        p.leaf = .44*pulse(.06,.24,.56,.83);
        p.blink = .46+.51*pulse(.16,.4,.68,.90);
        break;
      case 'swimEnter': case 'swim': case 'swimExit':
        p.reveal = clip === 'swim' ? .46 : .82;
        p.rootY = clip === 'swim' ? .65*wave(q) : 0;
        p.tilt = clip === 'swimExit' ? .08*wave(q,4)*pulse(.31,.52,.73,1) : .034*wave(q);
        p.left = {x:wave(q)*2,y:-Math.max(0,wave(q))*1.9};
        p.right = {x:-wave(q)*2,y:-Math.max(0,-wave(q))*1.9};
        break;
      case 'rideHop':
        p.reveal = .68*pulse(0,.22,.57,1);
        p.rootY = -7*pulse(.10,.35,.47,.70);
        break;
      case 'ridePaddle':
        p.reveal = .64;
        p.tilt = .045*wave(q,2);
        p.reach = .71*pulse(.1,.25,.62,.9);
        break;
      case 'dance':
        p.reveal = .92;
        p.rootX = 2.9*wave(q);
        p.rootY = -Math.abs(wave(q))*2.5;
        p.tilt = .10*wave(q);
        break;
      case 'chat':
        p.reveal = .17;
        p.leaf = .35*pulse(.12,.32,.4,.60);
        p.gaze = .48;
        break;
      case 'watch': case 'sniff': case 'peek': case 'greet': {
        const look = clip === 'peek' || clip === 'greet' ? pulse(.23,.42,.53,.83) : pulse(.03,.25,.64,.98);
        p.reveal = (clip === 'sniff' ? .48 : .36)*look;
        p.gaze = clip === 'greet' ? 0 : .9*look;
        p.leaf = .37*look;
        p.tilt = (clip === 'greet' ? .044 : -.028)*look;
        break;
      }
      case 'startle':
        p.reveal = .52*(1-pulse(0,.19,.54,.88));
        p.squash = 1-.085*pulse(.0,.18,.65,.93);
        p.blink = Math.min(1.24,1+.24*pulse(0,.20,.23,.37));
        break;
      case 'slip':
        p.reveal = .92;
        p.rootX = 3.5*wave(q)*pulse(0,.25,.48,1);
        p.tilt = .115*wave(q)*pulse(0,.25,.48,1);
        break;
      case 'rainLook':
        p.reveal = .18*pulse(.06,.27,.57,.92);
        p.tilt = -.036*wave(q);
        break;
      case 'fold':
        p.reveal = .60*(1-ease(q));
        p.squash = 1-.07*ease(q);
        break;
    }
    if (expression === 'sleepy') p.blink = .22;
    if (expression === 'happy' && (clip === 'warmth' || clip === 'bask')) p.warmSmile = true;
    if (expression === 'surprised') p.blink = Math.min(1.25,p.blink*1.19);
    if (expression === 'sad') p.reveal *= .85;
    if (reduced) {
      p.rootX=0; p.rootY=0; p.tilt=0; p.sway=0;
      p.left={x:0,y:0}; p.right={x:0,y:0};
    }
    return p;
  }

  function reducedPhase(clip) {
    if (['shelfFront','shelfBack','shelfBackGreet','perch','fold','stop'].includes(clip)) return 1;
    return .36;
  }

  function draw(ctx, art, clip, seconds, options = {}) {
    const base = options.pose ?? poseAt(clip,seconds,options);
    const p = options.tap ? {...base,reveal:options.tapReveal} : base;
    const scale = options.scale ?? 1, x = options.x ?? 0, y = options.y ?? 0;
    ctx.save();
    ctx.translate(x + p.rootX*scale,y + p.rootY*scale);
    ctx.scale(1,p.squash);
    if (p.rear) rig.drawBack(ctx, art, { scale,settle:p.seated,sway:p.sway,flip:options.flip,leafState:options.leafState,snow:options.snow });
    else rig.draw(ctx, art, options.leafTilt ? {...p,leaf:p.leaf-options.leafTilt*3} : p,
      { scale,flip:options.flip,leafState:options.leafState,snow:options.snow,bodyCover:options.bodyCover,tap:options.tap });
    ctx.restore();
    return p;
  }

  return { catalog, aliases, resolve, poseAt, draw };
});
