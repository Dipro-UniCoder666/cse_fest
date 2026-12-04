import { easeInOutCubic, easeOutCubic, smoothstep, hash01, unit, projectSpherePoint, finalArtworkBox } from './formations.js';
import { drawCloud, drawCore, drawStableCloud, drawCseFinalAtmosphere } from './particles.js';

const TAU = Math.PI * 2;
const openingLogoOpacity = .72;
const openingLogoStagger = .35;
const openingLogoFade = .55;

export const SCENES = Object.freeze({
  black:[0,0], logos:[0,3.25], converge:[3.25,4.75], portal:[4.75,6.75], reveal:[6.75,10.25], burst:[10.25,11.25], finale:[11.25,15.25], finalHold:[15.25,Infinity]
});

export function sceneAt(seconds){
  if(seconds<SCENES.logos[0])return 'black';
  if(seconds<SCENES.converge[0])return 'logos';
  if(seconds<SCENES.portal[0])return 'converge';
  if(seconds<SCENES.reveal[0])return 'portal';
  if(seconds<SCENES.burst[0])return 'reveal';
  if(seconds<SCENES.finale[0])return 'burst';
  if(seconds<SCENES.finalHold[0])return 'finale';
  return 'finalHold';
}

function lerp(a,b,t){return a+(b-a)*t;}
function fitCloud(ctx,cloud,box,elapsed,opacity=1,delay=0){
  const entrance=unit((elapsed-delay)/1.5), eased=easeOutCubic(entrance);
  for(let i=0;i<cloud.count;i++){
    const reveal=eased;
    const cx=box.cx+(cloud.x[i]*box.w),cy=box.cy+(cloud.y[i]*box.h);
    const angle=cloud.phase[i]*2.1, radius=Math.max(box.w,box.h)*(.32*(1-reveal));
    cloud.drawX[i]=lerp(box.cx+Math.cos(angle)*radius,cx,reveal);
    cloud.drawY[i]=lerp(box.cy+Math.sin(angle)*radius,cy,reveal);
    cloud.drawA[i]=opacity*reveal;
  }
}

const projected={x:0,y:0,depth:0,scale:1};
function globePoint(assets,cloudIndex,i,width,height,yaw,pitch,cx=width/2,cy=height*.49,radius=Math.min(width,height)*.29){
  return projectSpherePoint(assets.sphere,assets.globeOffsets[cloudIndex]+i,cx,cy,radius,yaw,pitch,projected);
}
function drawGlobeAura(ctx,cx,cy,radius,time,strength){
  if(strength<=0)return;
  drawCore(ctx,cx,cy,radius*1.02,time,strength*.72);
  ctx.save();ctx.translate(cx,cy);ctx.globalCompositeOperation='lighter';
  ctx.strokeStyle=`rgba(112,169,255,${.17*strength})`;ctx.lineWidth=1;
  ctx.beginPath();ctx.ellipse(0,0,radius*1.14,radius*.39,time*.22,0,Math.PI*2);ctx.stroke();
  ctx.strokeStyle=`rgba(255,198,126,${.11*strength})`;
  ctx.beginPath();ctx.ellipse(0,0,radius*.43,radius*1.12,-time*.16,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<24;i++){
    const a=i*Math.PI*2/24-time*.32,x=Math.cos(a)*radius*1.14,y=Math.sin(a)*radius*.39;
    const blink=.24+.66*(.5+.5*Math.sin(time*.004+i*1.7));
    ctx.fillStyle=`rgba(196,220,255,${blink*strength*.75})`;ctx.beginPath();ctx.arc(x,y,1.05,0,Math.PI*2);ctx.fill();
  }
  ctx.restore();
}

function captureCloud(trails,cloud){
  if(!trails||!cloud.hasPrev)return;
  for(let i=0;i<cloud.count;i+=27){
    const dx=cloud.drawX[i]-cloud.prevX[i],dy=cloud.drawY[i]-cloud.prevY[i];
    if(dx*dx+dy*dy>2.5)trails.emit(cloud.prevX[i],cloud.prevY[i],cloud.drawX[i],cloud.drawY[i],cloud.r[i],cloud.g[i],cloud.b[i],Math.min(1,Math.sqrt(dx*dx+dy*dy)/15));
  }
}
function savePrevious(cloud){cloud.prevX.set(cloud.drawX);cloud.prevY.set(cloud.drawY);cloud.hasPrev=true;}

function openingImageDrawBox(box,image,index){
  const opticalScale=index===0?1.14:index===2?.945:1;
  const scale=Math.min(box.w/image.naturalWidth,box.h/image.naturalHeight)*opticalScale;
  return {cx:box.cx,cy:box.cy-(index===2?box.h*.02:0),w:image.naturalWidth*scale,h:image.naturalHeight*scale};
}

function openingLogoReveal(index,seconds){
  return unit((seconds-index*openingLogoStagger)/openingLogoFade);
}

function drawOpeningImages(ctx,assets,seconds,imageOpacity=1){
  if(!assets.openingImages||!assets.logoBoxes)return;
  assets.openingImages.forEach((image,index)=>{
    if(index===2)return;
    const reveal=openingLogoReveal(index,seconds);
    if(reveal<=0)return;
    const box=assets.logoBoxes[index];
    const drawn=openingImageDrawBox(box,image,index);
    const w=drawn.w,h=drawn.h;
    ctx.save();
    ctx.globalAlpha=easeOutCubic(reveal)*imageOpacity;
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,drawn.cx-w/2,drawn.cy-h/2,w,h);
    ctx.restore();
  });
}

function drawDigitronImage(assets,seconds,imageOpacity=1){
  const element=document.querySelector('#digitron-opening');
  if(!element||!assets.openingImages||!assets.logoBoxes)return;
  const reveal=openingLogoReveal(2,seconds);
  if(reveal<=0||imageOpacity<=0){
    element.style.display='none';
    return;
  }
  const box=assets.logoBoxes[2],image=assets.openingImages[2];
  if(!image.naturalWidth||!image.naturalHeight)return;
  const drawn=openingImageDrawBox(box,image,2);
  element.style.display='block';
  element.style.left=`${drawn.cx-drawn.w/2}px`;
  element.style.top=`${drawn.cy-drawn.h/2}px`;
  element.style.width=`${drawn.w}px`;
  element.style.height=`${drawn.h}px`;
  element.style.opacity=String(easeOutCubic(reveal)*imageOpacity);
}

export function renderScene(ctx, assets, seconds, width, height, effects){
  const scene=sceneAt(seconds), local=seconds-SCENES[scene][0];
  if(scene!=='logos'&&scene!=='converge'){
    const element=document.querySelector('#digitron-opening');
    if(element)element.style.display='none';
  }
  const {logos,wordmark,symbol,logoBoxes,fireworks,trails}=assets;
  const {dt,canvasTime}=effects;
  if(scene==='finalHold')document.body.classList.add('finale');else document.body.classList.remove('finale');
  if(scene==='logos'){
    drawOpeningImages(ctx,assets,seconds,1);
    drawDigitronImage(assets,seconds,1);
    fireworks.update(effects.dt,width,height,canvasTime,{active:false,intensity:0});
    fireworks.draw(ctx,canvasTime,{dim:.72});
  } else if(scene==='converge'){
    const p=easeInOutCubic(local/1.5);
    const cx=width/2,cy=height*.49,scale=Math.min(width,height),radius=scale*.29;
    const imageFade=1-smoothstep(unit(p/.58));
    drawOpeningImages(ctx,assets,SCENES.logos[1],imageFade);
    drawDigitronImage(assets,SCENES.logos[1],imageFade);
    const yaw=local*.27,pitch=.15*Math.sin(local*.2);
    logos.forEach((cloud,cloudIndex)=>{
      const box=logoBoxes[cloudIndex];
      const image=assets.openingImages?.[cloudIndex];
      const drawn=image?openingImageDrawBox(box,image,cloudIndex):{w:box.w,h:box.h};
      for(let i=0;i<cloud.count;i++){
        const sourceW=cloud.sourceWidth||1,sourceH=cloud.sourceHeight||1;
        const sourceX=cloud.sourceX[i]/sourceW-.5,sourceY=cloud.sourceY[i]/sourceH-.5;
        const fromX=drawn.cx+sourceX*drawn.w,fromY=drawn.cy+sourceY*drawn.h;
        const stagger=unit((p-hash01(i+cloud.count*.1)*.10)/.90),e=easeInOutCubic(stagger);
        const target=globePoint(assets,cloudIndex,i,width,height,yaw,pitch,cx,cy,radius);
        const tx=target.x,ty=target.y,depth=target.depth,pointScale=target.scale;
        const dx=tx-fromX,dy=ty-fromY;
        const curve=Math.sin(e*Math.PI)*(18+hash01(i+cloudIndex*31)*22);
        const nx=-dy/Math.max(1,Math.hypot(dx,dy)),ny=dx/Math.max(1,Math.hypot(dx,dy));
        const outward=Math.sin(e*Math.PI)*((i%2===0?1:-1)*(10+hash01(i+79)*10));
        cloud.drawX[i]=lerp(fromX,tx,e)+nx*curve*.18+nx*outward*.35;
        cloud.drawY[i]=lerp(fromY,ty,e)+ny*curve*.18+ny*outward*.35;
        cloud.drawScale[i]=lerp(1,pointScale,e);
        cloud.drawA[i]=smoothstep(unit((p-.04)/.22))*lerp(1,.42+.58*depth,e);
      }
      savePrevious(cloud);
      drawByBuffer(ctx,cloud,canvasTime,1,Math.max(.82,width/1900),.075);
    });
    drawGlobeAura(ctx,cx,cy,radius,canvasTime,p*.46);
    trails.draw(ctx);fireworks.update(effects.dt,width,height,canvasTime,{active:local<3.5,intensity:1.2});fireworks.draw(ctx,canvasTime,{dim:.9});
  } else if(scene==='portal'){
    const cx=width/2,cy=height*.49,scale=Math.min(width,height),radius=scale*.29;
    const yaw=1.35+local*.24,pitch=.15*Math.sin(1+local*.55),pulse=1+.026*Math.sin(local*2.1);
    drawGlobeAura(ctx,cx,cy,radius*pulse,canvasTime,.68+.18*Math.sin(local*.8));
    logos.forEach((cloud,cloudIndex)=>{
      for(let i=0;i<cloud.count;i++){
        const point=globePoint(assets,cloudIndex,i,width,height,yaw,pitch,cx,cy,radius*pulse);
        cloud.drawX[i]=point.x;cloud.drawY[i]=point.y;cloud.drawScale[i]=point.scale;
        cloud.drawA[i]=.38+.62*point.depth;
      }
      captureCloud(trails,cloud);savePrevious(cloud);drawByBuffer(ctx,cloud,canvasTime,openingLogoOpacity,Math.max(.75,width/1900),.18);
    });
    trails.draw(ctx);fireworks.update(effects.dt,width,height,canvasTime,{active:local>1.8&&local<7.4,intensity:1.1});fireworks.draw(ctx,canvasTime,{dim:.76});
  } else if(scene==='reveal'){
    const cx=width/2,cy=height*.49,scale=Math.min(width,height);
    const emergence=easeOutCubic(local/1.4),hold=unit((local-1.4)/2.1),portalEnergy=1-emergence*.87;
    const yaw=3.27+local*.1,pitch=.15*Math.sin(5.4+local*.18),radius=scale*.29;
    logos.forEach((cloud,cloudIndex)=>{
      for(let i=0;i<cloud.count;i++){
        const point=globePoint(assets,cloudIndex,i,width,height,yaw,pitch,cx,cy,radius);
        const tx=point.x,ty=point.y,depth=point.depth;
        cloud.drawX[i]=tx;
        cloud.drawY[i]=ty;
        cloud.drawScale[i]=point.scale;cloud.drawA[i]=portalEnergy*(.42+.58*depth);
      }
      captureCloud(trails,cloud);savePrevious(cloud);drawByBuffer(ctx,cloud,canvasTime,portalEnergy*openingLogoOpacity,Math.max(.7,width/1900),.14);
    });
    for(let i=0;i<wordmark.count;i++){
      const wordW=Math.min(width*.62,scale*1.3),wordH=wordW/(wordmark.aspect||4.5);
      const x=cx+wordmark.x[i]*wordW,y=cy+wordmark.y[i]*wordH;
      const delay=wordmark.x[i]*.35+.32,emerge=easeOutCubic((local-delay)/1.55);
      wordmark.drawX[i]=x;wordmark.drawY[i]=y;wordmark.drawA[i]=emerge*(.86+.14*hold);
    }
    drawByBuffer(ctx,wordmark,canvasTime,1,Math.max(1,width/1700),.06,.58);
    trails.draw(ctx);fireworks.update(effects.dt,width,height,canvasTime,{active:false});fireworks.draw(ctx,canvasTime,{dim:.38});
  } else if(scene==='burst'){
    const p=easeOutCubic(local/1),cx=width/2,cy=height*.49,scale=Math.min(width,height);
    drawGlobeAura(ctx,cx,cy,scale*.29,canvasTime,.48*(1-p));
    logos.forEach(cloud=>{
      for(let i=0;i<cloud.count;i++){
        const distance=(.12+hash01(i+cloud.count*.3)*.9)*scale*p,angle=cloud.phase[i];
        const originX=cx+cloud.x[i]*scale*.035,originY=cy+cloud.y[i]*scale*.035;
        cloud.drawX[i]=originX+Math.cos(angle)*distance;cloud.drawY[i]=originY+Math.sin(angle)*distance*.78;
        cloud.drawA[i]=.32+.68*p;cloud.drawScale[i]=1;
      }
      captureCloud(trails,cloud);savePrevious(cloud);drawByBuffer(ctx,cloud,canvasTime,openingLogoOpacity,Math.max(1,width/1800),.16);
    });
    for(let i=0;i<wordmark.count;i++){
      const wordW=Math.min(width*.62,scale*1.3),wordH=wordW/(wordmark.aspect||4.5);
      const baseX=cx+wordmark.x[i]*wordW,baseY=cy+wordmark.y[i]*wordH;
      const angle=Math.atan2(wordmark.y[i],wordmark.x[i])+hash01(i)*.7,distance=(.15+hash01(i+173)*.9)*scale*p;
      wordmark.drawX[i]=baseX+Math.cos(angle)*distance;wordmark.drawY[i]=baseY+Math.sin(angle)*distance;wordmark.drawA[i]=Math.max(0,1-p*.8);
    }
    drawByBuffer(ctx,wordmark,canvasTime,1,Math.max(1,width/1700),.06,.82);
    trails.draw(ctx);fireworks.update(effects.dt,width,height,canvasTime,{active:local>1.1&&local<4,intensity:1.6});fireworks.draw(ctx,canvasTime,{dim:1.1});
  } else {
    const p=scene==='finale'?easeInOutCubic(local/3.8):1;
    const box=finalArtworkBox(width,height,1),size=Math.min(box.w,box.h);
    const reveal=scene==='finale'?easeInOutCubic((local-3.8)/.6):1;
    const symbolOpacity=scene==='finale'?reveal:1;
    const partyTime=seconds-(SCENES.finale[0]+4.4);
    const partyPulse=partyTime > 0 ? .82+.18*(.5+.5*Math.sin(partyTime*TAU/1.65)):1;
    if(scene==='finale'){
      const cx=width/2,cy=height*.49,scale=Math.min(width,height),sourceCount=logos.reduce((n,c)=>n+c.count,wordmark.count);
      let sourceIndex=0;
      const drawSource=(cloud,isWordmark=false)=>{
        for(let i=0;i<cloud.count;i++,sourceIndex++){
          let fromX,fromY;
          if(isWordmark){
            const wordW=Math.min(width*.62,scale*1.3),wordH=wordW/(wordmark.aspect||4.5);
            const baseX=cx+wordmark.x[i]*wordW,baseY=cy+wordmark.y[i]*wordH;
            const angle=Math.atan2(wordmark.y[i],wordmark.x[i])+hash01(i)*.7,dist=(.15+hash01(i+173)*.9)*scale;
            fromX=baseX+Math.cos(angle)*dist;fromY=baseY+Math.sin(angle)*dist;
          }else{
            const angle=cloud.phase[i],dist=(.12+hash01(i+cloud.count*.3)*.9)*scale;
            fromX=cx+cloud.x[i]*scale*.035+Math.cos(angle)*dist;
            fromY=cy+cloud.y[i]*scale*.035+Math.sin(angle)*dist*.78;
          }
          const dest=symbol.count?Math.floor(sourceIndex*symbol.count/sourceCount):0;
          cloud.drawX[i]=lerp(fromX,box.cx+symbol.x[dest]*box.w,p);cloud.drawY[i]=lerp(fromY,box.cy+symbol.y[dest]*box.h,p);
          cloud.drawA[i]=(isWordmark ? .2 : .32)*(1-p)+p;cloud.drawScale[i]=1;
        }
        captureCloud(trails,cloud);savePrevious(cloud);
        const movingOpacity=(local<8.3?1:1-symbolOpacity)*(isWordmark?1:openingLogoOpacity);
        drawByBuffer(ctx,cloud,canvasTime,movingOpacity,Math.max(.8,width/1850),isWordmark ? .06 : .12);
      };
      logos.forEach(cloud=>drawSource(cloud));drawSource(wordmark,true);
      drawStableCloud(ctx,symbol.raster,box,symbolOpacity*partyPulse);
      trails.draw(ctx);fireworks.update(effects.dt,width,height,canvasTime,{active:local<3,intensity:.65});fireworks.draw(ctx,canvasTime,{dim:.44});
      drawCseFinalAtmosphere(ctx,symbol,box,Math.max(0,partyTime),symbolOpacity);
    } else {
      drawStableCloud(ctx,symbol.raster,box,partyPulse);
      fireworks.update(effects.dt,width,height,canvasTime,{active:true,intensity:.48});fireworks.draw(ctx,canvasTime,{dim:.65});
      drawCseFinalAtmosphere(ctx,symbol,box,Math.max(0,partyTime));
    }
  }
  return {scene,local};
}

function drawByBuffer(ctx,cloud,time,opacity,radius,glow,twinkle=.12){drawCloud(ctx,cloud,{time,opacity,radius,glow,twinkle});}


