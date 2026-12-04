const TAU = Math.PI * 2;

export function drawCloud(ctx, cloud, { time = 0, opacity = 1, radius = 1.4, glow = .13, twinkle = .12 } = {}) {
  const n = cloud.count;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const fixed = cloud.stablePoints === true;
    const breathe = fixed ? 1 : 1 - twinkle + twinkle * (.5 + .5 * Math.sin(time * .0018 + cloud.phase[i]));
    const a = Math.max(0, Math.min(1, cloud.drawA[i] * cloud.alpha[i] * opacity * breathe));
    if (a < .004) continue;
    const drift = cloud.amplitude[i];
    const x = fixed ? cloud.drawX[i] : cloud.drawX[i] + Math.sin(time * .00065 + cloud.phase[i]) * drift;
    const y = fixed ? cloud.drawY[i] : cloud.drawY[i] + Math.cos(time * .00078 + cloud.phase[i] * 1.17) * drift;
    const color = `rgb(${cloud.r[i]},${cloud.g[i]},${cloud.b[i]})`;
    ctx.fillStyle = color;
    ctx.globalAlpha = a * glow * (fixed ? .55 : 1);
    const pointScale=cloud.drawScale?.[i]||1;
    ctx.beginPath(); ctx.arc(x, y, radius * pointScale * (fixed ? 1.65 : 2.25), 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(x, y, radius * pointScale * (fixed ? .82 : .75 + .35*breathe), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

export function drawCore(ctx, x, y, radius, time, strength = 1) {
  const pulse = 1 + .06 * Math.sin(time * .0023);
  const r = radius * pulse;
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, `rgba(255,245,222,${.66*strength})`);
  gradient.addColorStop(.12, `rgba(255,222,163,${.30*strength})`);
  gradient.addColorStop(.4, `rgba(110,156,255,${.10*strength})`);
  gradient.addColorStop(1, 'rgba(30,55,120,0)');
  ctx.fillStyle = gradient; ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
}

export function drawStableCloud(ctx, image, box, opacity = 1) {
  if(!image||opacity<=0)return;
  ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=opacity;
  ctx.drawImage(image,box.cx-box.w/2,box.cy-box.h/2,box.w,box.h);ctx.restore();
}

// Final-scene accents are overlays on the approved source point cloud. The base
// artwork remains unchanged; these cues add restrained twinkle and movement.
export function drawCseFinalAtmosphere(ctx, cloud, box, time, opacity=1) {
  if(!cloud||!cloud.finalDetails)return;
  const xAt=x=>box.cx+x*box.w,yAt=y=>box.cy+y*box.h;
  ctx.save();ctx.globalCompositeOperation='lighter';

  drawBuildingText(ctx,cloud,cloud.finalDetails.buildingText,xAt,yAt,time,opacity);

  // Keep the side notes present while the formation builds, then blink them.
  if(time<=0){drawMusicNotes(ctx,cloud,xAt,yAt,opacity,0);ctx.restore();return;}

  // A crisp pass makes the flag, tower, PrSTU lettering and arch read clearly.
  for(const i of cloud.finalDetails.building){
    const x=cloud.x[i],y=cloud.y[i];
    const a=cloud.alpha[i]*.44*opacity;
    ctx.fillStyle=`rgba(${cloud.r[i]},${cloud.g[i]},${cloud.b[i]},${a})`;
    ctx.beginPath();ctx.arc(xAt(x),yAt(y),1.15,0,TAU);ctx.fill();
  }

  ctx.save();ctx.globalCompositeOperation='source-over';
  for(const i of cloud.finalDetails.centreHeadPoints){
    const x=cloud.x[i],y=cloud.y[i],a=cloud.alpha[i]*.28*opacity;
    ctx.fillStyle=`rgba(${cloud.r[i]},${cloud.g[i]},${cloud.b[i]},${a})`;
    ctx.beginPath();ctx.arc(xAt(x),yAt(y),.95,0,TAU);ctx.fill();
  }
  ctx.restore();

  // Deterministic, source-coloured pin flashes give the full formation a soft
  // party shimmer without animating or altering its individual source details.
  for(const i of cloud.finalDetails.twinkle){
    const shimmer=Math.max(0,Math.sin(time*3.25+cloud.phase[i]*1.7));
    const headScale=cloud.finalDetails.centreHeadMask[i] ? .42 : 1;
    const flash=Math.pow(shimmer,7)*.62*headScale*opacity;
    if(flash<.06)continue;
    ctx.fillStyle=`rgba(${cloud.r[i]},${cloud.g[i]},${cloud.b[i]},${flash})`;
    ctx.beginPath();ctx.arc(xAt(cloud.x[i]),yAt(cloud.y[i]),1.25,0,TAU);ctx.fill();
  }

  // The two musical notes at the sides blink on alternating beats.
  drawMusicNotes(ctx,cloud,xAt,yAt,opacity,time);

  // Brightness waves travel over the approved radial points in alternating
  // bursts. They follow the source rays exactly, so no detached sparks appear.
  drawFireworkWave(ctx,cloud,cloud.finalDetails.leftFirework,-.305,-.365,xAt,yAt,time,0,opacity);
  drawFireworkWave(ctx,cloud,cloud.finalDetails.rightFirework,.335,-.345,xAt,yAt,time,1.2,opacity);
  ctx.restore();
}

function drawBuildingText(ctx,cloud,points,xAt,yAt,time,opacity){
  ctx.save();
  for(const i of points){
    const pulse=time>0?.5+.5*Math.sin(time*3.1+cloud.phase[i]):.88;
    const x=xAt(cloud.x[i]),y=yAt(cloud.y[i]);
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle=`rgba(${cloud.r[i]},${cloud.g[i]},${cloud.b[i]},${cloud.alpha[i]*opacity*(.006+.018*Math.pow(pulse,4))})`;
    ctx.beginPath();ctx.arc(x,y,.4,0,TAU);ctx.fill();
    ctx.globalCompositeOperation='source-over';
    const coreAlpha=Math.min(1,cloud.alpha[i]*opacity*(.92+.08*pulse)*1.1);
    ctx.fillStyle=`rgba(${cloud.r[i]},${cloud.g[i]},${cloud.b[i]},${coreAlpha})`;
    ctx.beginPath();ctx.arc(x,y,.42,0,TAU);ctx.fill();
  }
  ctx.restore();
}

function drawMusicNotes(ctx,cloud,xAt,yAt,opacity,time){
  ctx.save();
  ctx.globalCompositeOperation='source-over';
  for(let n=0;n<2;n++){
    const points=n===0?cloud.finalDetails.leftNote:cloud.finalDetails.rightNote;
    const beat=(time+n*1.2)%2.4;
    const blink=time>0&&beat<.72?Math.sin(Math.PI*beat/.72):0;
    const level=time>0 ? .72+.28*Math.pow(Math.max(0,blink),2) : .86;
    for(const i of points){
      const a=cloud.alpha[i]*opacity*level,x=xAt(cloud.x[i]),y=yAt(cloud.y[i]);
      ctx.fillStyle=`rgba(${cloud.r[i]},${cloud.g[i]},${cloud.b[i]},${a})`;
      ctx.beginPath();ctx.arc(x,y,.72,0,TAU);ctx.fill();
    }
  }
  ctx.restore();
}

function drawFireworkWave(ctx,cloud,points,cx,cy,xAt,yAt,time,offset,opacity){
  const beat=(time+offset)%2.4;
  if(beat>=1.3)return;
  const front=.04+.91*(beat/1.3),envelope=Math.sin(Math.PI*beat/1.3);
  for(const i of points){
    const dx=(cloud.x[i]-cx)/.145,dy=(cloud.y[i]-cy)/.155;
    const radius=Math.hypot(dx,dy),distance=Math.abs(radius-front);
    const wave=Math.exp(-distance*distance/(2*.075*.075))*envelope;
    if(wave<.035)continue;
    const a=cloud.alpha[i]*opacity*wave*.32;
    ctx.fillStyle=`rgba(${cloud.r[i]},${cloud.g[i]},${cloud.b[i]},${a*.08})`;
    ctx.beginPath();ctx.arc(xAt(cloud.x[i]),yAt(cloud.y[i]),1.55,0,TAU);ctx.fill();
    ctx.fillStyle=`rgba(${cloud.r[i]},${cloud.g[i]},${cloud.b[i]},${a})`;
    ctx.beginPath();ctx.arc(xAt(cloud.x[i]),yAt(cloud.y[i]),1.05,0,TAU);ctx.fill();
  }
}

export class TrailSystem {
  constructor(limit = 900) { this.limit = limit; this.items = []; this.cursor = 0; }
  emit(x1,y1,x2,y2,r,g,b,energy=1) {
    let item;
    if (this.items.length < this.limit) { item = {}; this.items.push(item); }
    else { item = this.items[this.cursor]; this.cursor = (this.cursor + 1) % this.limit; }
    item.x=x2; item.y=y2; item.vx=(x2-x1)*.38; item.vy=(y2-y1)*.38;
    item.r=r; item.g=g; item.b=b; item.life=.24+energy*.18; item.max=item.life; item.energy=energy;
  }
  update(dt) {
    for (let i=this.items.length-1;i>=0;i--) {
      const p=this.items[i]; p.life-=dt;
      if (p.life<=0) { this.items.splice(i,1); continue; }
      p.x+=p.vx*dt*60; p.y+=p.vy*dt*60; p.vx*=Math.pow(.965,dt*60); p.vy*=Math.pow(.965,dt*60);
    }
  }
  draw(ctx) {
    ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
    for (const p of this.items) {
      const a=Math.max(0,p.life/p.max)*.42*p.energy;
      ctx.strokeStyle=`rgba(${p.r},${p.g},${p.b},${a})`; ctx.lineWidth=.55+1.25*a;
      ctx.beginPath(); ctx.moveTo(p.x-p.vx*2.6,p.y-p.vy*2.6); ctx.lineTo(p.x,p.y); ctx.stroke();
    }
    ctx.restore();
  }
  clear() { this.items.length=0; this.cursor=0; }
}
