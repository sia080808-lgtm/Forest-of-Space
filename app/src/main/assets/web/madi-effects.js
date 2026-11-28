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

  // The three leaves are visual only. Their paint is already loaded with the seasonal props.
  const leaves = [
    ['prop_ginkgo-1',1.30,.77,0,12,-11,7,2.05,8.6],
    ['prop_maple-2',1.38,.84,6,17,-18,4,-2.2,8.2],
    ['prop_ginkgo-2',1.47,.91,10,9,-8,14,2.74,7.4]
  ];
  const lean = {ridley:.125,bonbon:.15,neolbi:.085,bosong:.148,jureong:.11,
    superbum:.077,maria:.165,dico:.185,duri:.12,madi:.09};
  const clamp = n => Math.max(0,Math.min(1,n));
  const ease = n => { const u=clamp(n); return u*u*(3-2*u); };

  function receiveWind(species, age, direction) {
    const u=age/.82;
    return u>0&&u<1 ? Math.sin(u*Math.PI*2.1)*(1-u)**.72*(lean[species]??.10)*direction : 0;
  }

  function gust(ctx, assets, { x, y, targetX, targetY, scale=1, time, reduced=false }) {
    if(reduced||time<=.56||time>=3.45)return;
    const alpha=.89*ease((time-.56)/.3)*(1-ease((time-2.81)/.64));
    const direction=Math.sign(targetX-x)||1;
    const span=Math.abs(targetX-x);
    for(const [key,delay,flight,spread,height,out,land,turn,width] of leaves){
      const image=assets[key];
      if(!image)continue;
      const u=clamp((time-delay)/flight),p=ease(u),arc=Math.sin(Math.PI*u);
      const start=Math.min((36+spread*.53)*scale,span*.48);
      const end=Math.max(span+out*scale,start+3);
      const lx=x+direction*(start+(end-start)*p);
      const ly=y+(5+spread*.58)*scale+(targetY-y+(land-5-spread*.58)*scale)*p;
      const flutter=Math.sin(u*Math.PI*3.6+spread*.4)*arc;
      const lift=scale*(arc*height+1.4*flutter);
      const size=width*scale,h=size*image.height/image.width;
      ctx.save();ctx.globalAlpha=alpha*(.25-.15*arc);ctx.fillStyle='#69552f';
      ctx.beginPath();ctx.ellipse(lx,ly,2.8*scale,1.0*scale,0,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=alpha;ctx.translate(lx+direction*2.45*scale*flutter,ly-lift);
      ctx.rotate(direction*(-.18+turn*p+flutter*.56));ctx.scale(1,.57+.43*Math.abs(Math.cos(u*5+spread*.1)));
      ctx.drawImage(image,-size/2,-h/2,size,h);ctx.restore();
    }
  }

  return { heat, gust, receiveWind };
});
