import { imageToParticles, textToParticles, logoLayout, fibonacciSphere, rasterizeStableCloud } from './formations.js';
import { Fireworks } from './fireworks.js';
import { TrailSystem } from './particles.js';
import { cameraZoom, applyCamera } from './camera.js';
import { renderScene, sceneAt, SCENES } from './transitions.js';

const canvas=document.querySelector('#sky'),ctx=canvas.getContext('2d',{alpha:false,desynchronized:true});
const stateLabel=document.querySelector('#show-state'),pauseButton=document.querySelector('#pause-button');
const loadingNote=document.querySelector('#loading-note');
const assets={logos:[],wordmark:null,symbol:null,sphere:null,globeOffsets:[],logoBoxes:[],fireworks:new Fireworks(),trails:new TrailSystem(760)};
let width=0,height=0,dpr=1,startedAt=0,pausedAt=0,totalPaused=0,paused=false,lastFrame=0,elapsed=0,raf=0,loaded=false;
let visualTime=0,frameAverage=16.7,fpsFrameAverage=16.7,finalMetricsLogged=false,finalHoldStarted=0,finalHoldFrames=0;

function loadOpeningImage(url){
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.decoding='async';
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error(`Could not load opening logo ${url}`));
    image.src=url;
  });
}

function resize(){
  const rect=canvas.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);
  dpr=Math.min(window.devicePixelRatio||1,1.8);
  canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
  ctx.setTransform(dpr,0,0,dpr,0,0);
  assets.logoBoxes=logoLayout(width,height,assets.logos);
}

async function loadAssets(){
  const manifestResponse=await fetch('/assets/asset_manifest.json');
  if(!manifestResponse.ok)throw new Error(`Asset manifest could not load (${manifestResponse.status}): /assets/asset_manifest.json`);
  const manifest=await manifestResponse.json();
  if(manifest.manifestVersion!==1||manifest.batchLogos?.map(x=>x.id).join(',')!=='eniac_01,algorion_02,digitron_03')
    throw new Error('Asset manifest is missing the verified ENIAC → ALGORION → DIGITRON order.');
  if(!manifest.finalArtwork?.source?.webPath)throw new Error('Asset manifest has no verified root CSE_SYNC_Symbol source path.');
  const budgets={
    eniac_01:{limit:3800,alphaMin:48,maxSide:1024,seed:11,normalizeSquare:true,squareFill:.82,deterministicGrid:true,gridSpacing:6},
    algorion_02:{limit:5000,alphaMin:48,maxSide:1024,seed:23,normalizeSquare:true,squareFill:.82,deterministicGrid:true,gridSpacing:6},
    digitron_03:{limit:3800,alphaMin:48,maxSide:1024,seed:37,normalizeSquare:true,squareFill:.82,deterministicGrid:true,gridSpacing:6}
  };
  const clouds=await Promise.all(manifest.batchLogos.map(entry=>{
    const options=budgets[entry.id];
    if(!options)throw new Error(`Manifest has no particle options for ${entry.showName||entry.id}.`);
    const sourceUrl=entry.id==='eniac_01'
      ? '/Eniac_01.png'
      : entry.id==='algorion_02'
        ? '/Algorion_02.png'
        : '/assets/processed/opening/DIGITRON_03_FINAL.png';
    return imageToParticles(sourceUrl,{...options,normalizeSquare:false,squareFill:1});
  }));
  assets.logos=clouds;
  assets.openingImages=await Promise.all([
    loadOpeningImage('/Eniac_01.png'),
    loadOpeningImage('/Algorion_02.png'),
    loadOpeningImage('/assets/processed/opening/DIGITRON_03_FINAL.png')
  ]);
  if(!document.querySelector('#digitron-opening')){
    const digitron=document.createElement('img');
    digitron.id='digitron-opening';
    digitron.alt='DIGITRON 03';
    digitron.draggable=false;
    digitron.src='/assets/processed/opening/DIGITRON_03_FINAL.png';
    document.querySelector('#show').prepend(digitron);
  }
  assets.globeOffsets=[0,clouds[0].count,clouds[0].count+clouds[1].count];
  assets.sphere=fibonacciSphere(clouds.reduce((sum,cloud)=>sum+cloud.count,0));
  assets.wordmark=textToParticles('Get Ready!',{limit:1800,seed:71});
  assets.symbol=await imageToParticles(manifest.finalArtwork.source.webPath,{limit:20000,alphaMin:3,maxSide:1254,spacing:1,seed:101,nearBlackCutoff:2,pointDetection:true,peakThreshold:72,minDistance:3.2,detailRegion:{left:568,top:240,right:692,bottom:276},detailMinDistance:1.8,coverageGamma:.9});
  if(!assets.symbol.count)throw new Error(`No visible artwork particles were sampled from ${manifest.finalArtwork.source.absolutePath}.`);
  assets.symbol.raster=rasterizeStableCloud(assets.symbol,1254);
  assets.manifest=manifest;
  resize();loaded=true;document.body.classList.remove('loading');loadingNote.setAttribute('aria-hidden','true');
  stateLabel.textContent='THE SHOW IS BEGINNING';
  const total=clouds.reduce((sum,cloud)=>sum+cloud.count,0);
  console.info('[PrSTU CSE SYNC] Point formations ready:',{assetManifest:'/assets/asset_manifest.json',finalArtworkSource:manifest.finalArtwork.source.absolutePath,ENIAC:clouds[0].count,ALGORION:clouds[1].count,DIGITRON:clouds[2].count,'Get Ready!':assets.wordmark.count,'CSE SYNC':assets.symbol.count,globe:assets.sphere.count,totalOpeningPoints:total});
  console.info(`[PrSTU CSE SYNC] CSE SYNC light-centre targets: ${assets.symbol.count} points (${assets.symbol.detectedPeakCount} detected; minimum source spacing ${assets.symbol.minimumSourceSpacing}px)`);
  startedAt=performance.now();raf=requestAnimationFrame(frame);
}

function drawBlack(){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#030304';ctx.fillRect(0,0,width,height);}

function frame(now){
  raf=0;
  if(!loaded||paused)return;
  try{
    const rawFrameMs=lastFrame?Math.max(0,now-lastFrame):16.7;
    const dt=Math.min(.05,rawFrameMs/1000);lastFrame=now;
    frameAverage=frameAverage*.95+dt*1000*.05;
    fpsFrameAverage=fpsFrameAverage*.95+rawFrameMs*.05;
    elapsed=(now-startedAt-totalPaused)/1000;visualTime=now;drawBlack();
    const scene=sceneAt(elapsed),sceneElapsed=elapsed-SCENES[scene][0];
    ctx.save();applyCamera(ctx,width,height,cameraZoom(scene,sceneElapsed));
    const result=renderScene(ctx,assets,elapsed,width,height,{dt,canvasTime:visualTime});ctx.restore();
    if(result.scene==='finalHold'){
      if(!finalHoldStarted){finalHoldStarted=now;finalHoldFrames=0;}
      finalHoldFrames++;
      if(!finalMetricsLogged&&now-finalHoldStarted>=3000){
        const holdMs=now-finalHoldStarted,averageFPS=finalHoldFrames*1000/holdMs;
        console.info(`[PrSTU CSE SYNC] Final metrics: CSE=${assets.symbol.count} points, finalHoldFPS=${averageFPS.toFixed(1)}, frameMs=${(1000/averageFPS).toFixed(2)}`);
        finalMetricsLogged=true;
      }
    }else if(!finalMetricsLogged){finalHoldStarted=0;finalHoldFrames=0;}
    assets.trails.update(dt);
    stateLabel.textContent=paused?'SHOW PAUSED':result.scene==='finalHold'?'THE NIGHT IS YOURS':`${sceneLabel(result.scene)}  ·  ${formatTime(elapsed)}`;
    document.querySelector('#final-copy').setAttribute('aria-hidden',result.scene==='finalHold'?'false':'true');
    raf=requestAnimationFrame(frame);
  }catch(error){
    console.error('[PrSTU CSE SYNC] Animation frame failed:',error);
    stateLabel.textContent='SHOW ERROR · USE REPLAY';
    loadingNote.textContent=error.message||String(error);loadingNote.classList.add('error');loadingNote.setAttribute('aria-hidden','false');
    document.body.classList.add('show-error');
  }
}

function sceneLabel(scene){return ({black:'THE SKY OPENS',logos:'THREE BATCHES · ONE SKY',converge:'THE LOGOS BECOME ONE',portal:'A SPHERE OF LIGHT',reveal:'THE UNIVERSITY REVEAL',burst:'EVERYTHING IN MOTION',finale:'A MOMENT REASSEMBLES',finalHold:'THE NIGHT IS YOURS'})[scene]||'PrSTU CSE SYNC';}
function formatTime(seconds){const m=Math.floor(seconds/60),s=Math.floor(seconds%60);return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;}

function pause(){
  if(!loaded)return;
  paused=!paused;
  if(paused){pausedAt=performance.now();if(raf)cancelAnimationFrame(raf);raf=0;document.body.classList.add('paused');pauseButton.setAttribute('aria-label','Resume show');stateLabel.textContent='SHOW PAUSED';}
  else{totalPaused+=performance.now()-pausedAt;lastFrame=0;document.body.classList.remove('paused');pauseButton.setAttribute('aria-label','Pause show');raf=requestAnimationFrame(frame);}
}

function replay(){
  const now=performance.now();startedAt=now;totalPaused=0;pausedAt=0;lastFrame=0;elapsed=0;finalHoldStarted=0;finalHoldFrames=0;finalMetricsLogged=false;
  paused=false;assets.fireworks.clear();assets.trails.clear();
  for(const cloud of [...assets.logos,assets.wordmark,assets.symbol]){cloud.hasPrev=false;cloud.drawA.fill(0);cloud.prevX.fill(0);cloud.prevY.fill(0);}
  document.body.classList.remove('paused','finale','show-error');pauseButton.setAttribute('aria-label','Pause show');
  document.querySelector('#final-copy').setAttribute('aria-hidden','true');
  if(raf)cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);
}

pauseButton.addEventListener('click',pause);
document.querySelector('#replay-button').addEventListener('click',replay);
document.querySelector('#fullscreen-button').addEventListener('click',async()=>{
  try{
    if(!document.fullscreenElement){await document.documentElement.requestFullscreen();document.querySelector('#fullscreen-button').setAttribute('aria-label','Exit fullscreen');}
    else{await document.exitFullscreen();document.querySelector('#fullscreen-button').setAttribute('aria-label','Enter fullscreen');}
  }catch(error){console.warn('Fullscreen was unavailable:',error);}
});
document.addEventListener('fullscreenchange',()=>{resize();});
window.addEventListener('resize',resize,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&loaded&&!paused)pause();});

document.body.classList.add('loading');
loadAssets().catch(error=>{
  console.error('[PrSTU CSE SYNC] Asset preparation failed:',error);
  document.body.classList.remove('loading');stateLabel.textContent='SHOW COULD NOT LOAD';
  loadingNote.textContent=error.message||String(error);loadingNote.classList.add('error');loadingNote.setAttribute('aria-hidden','false');document.body.classList.add('show-error');
});
