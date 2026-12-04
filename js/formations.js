const TAU = Math.PI * 2;

function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6D2B79F5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeColorStyles(r, g, b, count) {
  const styles = new Array(count), byColor = new Map();
  for (let i = 0; i < count; i++) {
    const key = (r[i] << 16) | (g[i] << 8) | b[i];
    let style = byColor.get(key);
    if (style === undefined) {
      style = `rgb(${r[i]},${g[i]},${b[i]})`;
      byColor.set(key, style);
    }
    styles[i] = style;
  }
  return styles;
}

function makeCloud(points, width, height, seed, source, bounds = null) {
  const n = points.length;
  if (!bounds && n) {
    let left=width,top=height,right=0,bottom=0;
    for(const p of points){left=Math.min(left,p.x);top=Math.min(top,p.y);right=Math.max(right,p.x);bottom=Math.max(bottom,p.y);}
    bounds={left,top,width:Math.max(1,right-left+1),height:Math.max(1,bottom-top+1)};
  }
  bounds ||= {left:0,top:0,width,height};
  const x = new Float32Array(n), y = new Float32Array(n), sourceX = new Float32Array(n), sourceY = new Float32Array(n);
  const r = new Uint8Array(n), g = new Uint8Array(n), b = new Uint8Array(n);
  const alpha = new Float32Array(n), phase = new Float32Array(n), amplitude = new Float32Array(n);
  const drawX = new Float32Array(n), drawY = new Float32Array(n), drawA = new Float32Array(n), drawScale = new Float32Array(n);
  const prevX = new Float32Array(n), prevY = new Float32Array(n);
  const random = seeded(seed);
  for (let i = 0; i < n; i++) {
    const p = points[i];
    x[i] = (p.x - bounds.left) / bounds.width - .5; y[i] = (p.y - bounds.top) / bounds.height - .5;
    sourceX[i] = p.x; sourceY[i] = p.y;
    r[i] = p.r; g[i] = p.g; b[i] = p.b;
    alpha[i] = p.alpha; phase[i] = random() * TAU; amplitude[i] = .28 + random() * .92; drawScale[i]=1;
  }
  const colorStyles=makeColorStyles(r,g,b,n);
  return { count:n, x,y,sourceX,sourceY,r,g,b,colorStyles,alpha,phase,amplitude,drawX,drawY,drawA,drawScale,prevX,prevY,hasPrev:false,source,aspect:bounds.width/bounds.height };
}

function makeSquareCloud(points, width, height, seed, source, bounds, fill = .78) {
  const n = points.length;
  const x = new Float32Array(n), y = new Float32Array(n), sourceX = new Float32Array(n), sourceY = new Float32Array(n);
  const r = new Uint8Array(n), g = new Uint8Array(n), b = new Uint8Array(n);
  const alpha = new Float32Array(n), phase = new Float32Array(n), amplitude = new Float32Array(n);
  const drawX = new Float32Array(n), drawY = new Float32Array(n), drawA = new Float32Array(n), drawScale = new Float32Array(n);
  const prevX = new Float32Array(n), prevY = new Float32Array(n);
  const random = seeded(seed);
  const scale = fill / Math.max(bounds.width, bounds.height);
  for (let i = 0; i < n; i++) {
    const p = points[i];
    x[i] = (p.x - (bounds.left + bounds.width / 2)) * scale;
    y[i] = (p.y - (bounds.top + bounds.height / 2)) * scale;
    sourceX[i] = p.x; sourceY[i] = p.y;
    r[i] = p.r; g[i] = p.g; b[i] = p.b;
    alpha[i] = p.alpha; phase[i] = random() * TAU; amplitude[i] = .28 + random() * .92; drawScale[i] = 1;
  }
  const colorStyles=makeColorStyles(r,g,b,n);
  return { count:n, x,y,sourceX,sourceY,r,g,b,colorStyles,alpha,phase,amplitude,drawX,drawY,drawA,drawScale,prevX,prevY,hasPrev:false,source,aspect:1 };
}

export async function imageToParticles(url, { limit = 1500, alphaMin = 28, maxSide = 1320, spacing = 2, seed = 1, nearBlackCutoff = null, detailSampling = false, detailCellSize = 4, coverageGamma = 1, pointDetection = false, peakThreshold = 70, minDistance = 3.4, detailRegion = null, detailMinDistance = 1.8, normalizeSquare = false, squareFill = .78, colorGain = 1, deterministicGrid = false, gridSpacing = 6 } = {}) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  const bitmap = await createImageBitmap(await response.blob());
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently:true, alpha:true });
  ctx.clearRect(0, 0, width, height); ctx.drawImage(bitmap, 0, 0, width, height); bitmap.close();
  const pixels = ctx.getImageData(0, 0, width, height).data;
  if(deterministicGrid){
    const step=Math.max(3,Math.round(gridSpacing)),stepX=step,stepY=Math.round(step*.866);
    const candidates=[];
    let left=width,top=height,right=0,bottom=0;
    for(let y=stepY/2;y<height;y+=stepY){
      const row=Math.floor(y/stepY),offset=row%2?stepX*.5:0;
      for(let x=Math.max(stepX*.5,offset);x<width;x+=stepX){
        let best=null,bestScore=-1;
        const x0=Math.max(0,Math.floor(x-step*.5)),x1=Math.min(width,Math.ceil(x+step*.5));
        const y0=Math.max(0,Math.floor(y-step*.5)),y1=Math.min(height,Math.ceil(y+step*.5));
        for(let sy=y0;sy<y1;sy++){
          for(let sx=x0;sx<x1;sx++){
            const p=(sy*width+sx)*4,a=pixels[p+3];
            const maxChannel=Math.max(pixels[p],pixels[p+1],pixels[p+2]);
            if(a<alphaMin||maxChannel<alphaMin)continue;
            const edge=(
              Math.abs(maxChannel-Math.max(pixels[(sy*width+Math.max(0,sx-1))*4],pixels[(sy*width+Math.max(0,sx-1))*4+1],pixels[(sy*width+Math.max(0,sx-1))*4+2]))+
              Math.abs(maxChannel-Math.max(pixels[(sy*width+Math.min(width-1,sx+1))*4],pixels[(sy*width+Math.min(width-1,sx+1))*4+1],pixels[(sy*width+Math.min(width-1,sx+1))*4+2]))
            )*.25;
            const score=maxChannel+edge+a*.08;
            if(score>bestScore){bestScore=score;best={x:sx,y:sy,p,a,maxChannel};}
          }
        }
        if(best){
          candidates.push(best);
          left=Math.min(left,best.x);top=Math.min(top,best.y);right=Math.max(right,best.x);bottom=Math.max(bottom,best.y);
        }
      }
    }
    if(!candidates.length)return makeSquareCloud([],width,height,seed,url,null,squareFill);
    const selected=candidates.length<=limit?candidates:Array.from({length:limit},(_,i)=>candidates[Math.floor((i+.5)*candidates.length/limit)]);
    const points=selected.map(c=>({x:c.x,y:c.y,r:pixels[c.p],g:pixels[c.p+1],b:pixels[c.p+2],alpha:c.a/255}));
    const bounds={left,top,width:Math.max(1,right-left+1),height:Math.max(1,bottom-top+1)};
    const cloud=normalizeSquare
      ? makeSquareCloud(points,width,height,seed,url,bounds,squareFill)
      : makeCloud(points,width,height,seed,url,bounds);
    cloud.sourceWidth=width;
    cloud.sourceHeight=height;
    cloud.stablePoints=true;cloud.detectedPeakCount=points.length;cloud.detailBridgeCount=0;cloud.minimumSourceSpacing=step;
    return cloud;
  }
  if(pointDetection){
    let detailBridgeCount=0;
    const intensityAt=(x,y)=>{const i=(y*width+x)*4;return Math.max(pixels[i],pixels[i+1],pixels[i+2]);};
    const peaks=[];
    for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
      const p=(y*width+x)*4,peak=Math.max(pixels[p],pixels[p+1],pixels[p+2]);
      if(peak<peakThreshold)continue;
      let maximum=true;
      for(let oy=-1;oy<=1&&maximum;oy++)for(let ox=-1;ox<=1;ox++){
        if(!ox&&!oy)continue;
        const q=((y+oy)*width+x+ox)*4,neighbor=Math.max(pixels[q],pixels[q+1],pixels[q+2]);
        if(neighbor>peak||(neighbor===peak&&q<p)){maximum=false;break;}
      }
      if(!maximum)continue;
      let weight=0,cx=0,cy=0;
      for(let oy=-2;oy<=2;oy++)for(let ox=-2;ox<=2;ox++){
        const nx=x+ox,ny=y+oy;if(nx<0||ny<0||nx>=width||ny>=height)continue;
        const value=intensityAt(nx,ny),w=Math.max(0,value-Math.max(peakThreshold*.48,peak*.42));
        weight+=w;cx+=nx*w;cy+=ny*w;
      }
      peaks.push({x:cx/weight,y:cy/weight,p,peak,score:peak+Math.max(0,peak-intensityAt(x-1,y))*0.28});
    }
    peaks.sort((a,b)=>b.score-a.score||a.p-b.p);
    const isDetailPoint=candidate=>detailRegion&&candidate.x>=detailRegion.left&&candidate.x<=detailRegion.right&&candidate.y>=detailRegion.top&&candidate.y<=detailRegion.bottom;
    const cellSize=minDistance,bins=new Map(),selected=[];
    for(const candidate of peaks){
      if(isDetailPoint(candidate))continue;
      const gx=Math.floor(candidate.x/cellSize),gy=Math.floor(candidate.y/cellSize);let crowded=false;
      for(let oy=-1;oy<=1&&!crowded;oy++)for(let ox=-1;ox<=1;ox++){
        const bin=bins.get(`${gx+ox},${gy+oy}`);if(!bin)continue;
        for(const point of bin){const dx=point.x-candidate.x,dy=point.y-candidate.y;if(dx*dx+dy*dy<cellSize*cellSize){crowded=true;break;}}
        if(crowded)break;
      }
      if(crowded)continue;
      const binKey=`${gx},${gy}`;if(!bins.has(binKey))bins.set(binKey,[]);bins.get(binKey).push(candidate);selected.push(candidate);
    }
    if(detailRegion){
      const detailBins=new Map(),detailSelected=[],detailCellSize=Math.max(.1,detailMinDistance);
      for(const candidate of peaks){
        if(!isDetailPoint(candidate))continue;
        const gx=Math.floor(candidate.x/detailCellSize),gy=Math.floor(candidate.y/detailCellSize);let crowded=false;
        for(let oy=-1;oy<=1&&!crowded;oy++)for(let ox=-1;ox<=1;ox++){
          const bin=detailBins.get(`${gx+ox},${gy+oy}`);if(!bin)continue;
          for(const point of bin){const dx=point.x-candidate.x,dy=point.y-candidate.y;if(dx*dx+dy*dy<detailCellSize*detailCellSize){crowded=true;break;}}
          if(crowded)break;
        }
        if(crowded)continue;
        const binKey=`${gx},${gy}`;if(!detailBins.has(binKey))detailBins.set(binKey,[]);detailBins.get(binKey).push(candidate);detailSelected.push(candidate);selected.push(candidate);
      }
      const textBounds={left:576,top:243,right:683,bottom:272};
      const textWidth=textBounds.right-textBounds.left+1,textHeight=textBounds.bottom-textBounds.top+1;
      const sourceMask=new Uint8Array(textWidth*textHeight);
      for(let y=0;y<textHeight;y++)for(let x=0;x<textWidth;x++){
        sourceMask[y*textWidth+x]=intensityAt(textBounds.left+x,textBounds.top+y)>=180?1:0;
      }
      const dilated=new Uint8Array(sourceMask.length),closed=new Uint8Array(sourceMask.length);
      for(let y=0;y<textHeight;y++)for(let x=0;x<textWidth;x++){
        let filled=false;
        for(let oy=-1;oy<=1&&!filled;oy++)for(let ox=-1;ox<=1;ox++){
          const nx=x+ox,ny=y+oy;
          if(nx>=0&&nx<textWidth&&ny>=0&&ny<textHeight&&sourceMask[ny*textWidth+nx]){filled=true;break;}
        }
        if(filled)dilated[y*textWidth+x]=1;
      }
      for(let y=1;y<textHeight-1;y++)for(let x=1;x<textWidth-1;x++){
        let filled=true;
        for(let oy=-1;oy<=1&&filled;oy++)for(let ox=-1;ox<=1;ox++){
          if(!dilated[(y+oy)*textWidth+x+ox]){filled=false;break;}
        }
        if(filled)closed[y*textWidth+x]=1;
      }
      let thinned=true;
      while(thinned){
        thinned=false;
        for(let phase=0;phase<2;phase++){
          const remove=[];
          for(let y=1;y<textHeight-1;y++)for(let x=1;x<textWidth-1;x++){
            const index=y*textWidth+x;
            if(!closed[index])continue;
            const neighbors=[
              closed[index-textWidth],closed[index-textWidth+1],closed[index+1],closed[index+textWidth+1],
              closed[index+textWidth],closed[index+textWidth-1],closed[index-1],closed[index-textWidth-1]
            ];
            const count=neighbors.reduce((sum,value)=>sum+value,0);
            let transitions=0;
            for(let i=0;i<neighbors.length;i++)if(!neighbors[i]&&neighbors[(i+1)%neighbors.length])transitions++;
            if(count<2||count>6||transitions!==1)continue;
            const [north,,east,,south,,west]=neighbors;
            const first=phase===0;
            if(first&&(north&&east&&south||east&&south&&west))continue;
            if(!first&&(north&&east&&west||north&&south&&west))continue;
            remove.push(index);
          }
          for(const index of remove)closed[index]=0;
          if(remove.length)thinned=true;
        }
      }
      const textTargets=[...detailSelected];
      while(true){
        let best=null,bestDistance=2.5,bestIntensity=-1;
        for(let y=1;y<textHeight-1;y++)for(let x=1;x<textWidth-1;x++){
          if(!closed[y*textWidth+x])continue;
          const sourceX=textBounds.left+x,sourceY=textBounds.top+y;
          let nearest=Infinity;
          for(const point of textTargets){
            const distance=Math.hypot(point.x-sourceX,point.y-sourceY);
            if(distance<nearest)nearest=distance;
          }
          const intensity=intensityAt(sourceX,sourceY);
          if(nearest>bestDistance+1e-6||(Math.abs(nearest-bestDistance)<=1e-6&&intensity>bestIntensity)){
            best={x:sourceX,y:sourceY,p:(sourceY*width+sourceX)*4,peak:intensity,score:intensity};
            bestDistance=nearest;bestIntensity=intensity;
          }
        }
        if(!best)break;
        textTargets.push(best);selected.push(best);detailBridgeCount++;
      }
    }
    const count=Math.min(limit,selected.length),points=new Array(count);let left=width,top=height,right=0,bottom=0;
    for(let i=0;i<count;i++){
      const c=selected[i],p=c.p,maxChannel=c.peak;
      points[i]={x:c.x,y:c.y,r:pixels[p],g:pixels[p+1],b:pixels[p+2],alpha:Math.min(1,.45+.55*Math.sqrt(maxChannel/255))};
      left=Math.min(left,c.x);top=Math.min(top,c.y);right=Math.max(right,c.x);bottom=Math.max(bottom,c.y);
    }
    const bounds=count?{left,top,width:Math.max(1,right-left),height:Math.max(1,bottom-top)}:null;
    const cloud=normalizeSquare&&bounds
      ? makeSquareCloud(points,width,height,seed,url,bounds,squareFill)
      : makeCloud(points,width,height,seed,url,bounds);
    cloud.stablePoints=true;cloud.detectedPeakCount=Math.min(count,selected.length-detailBridgeCount);cloud.detailBridgeCount=count-cloud.detectedPeakCount;cloud.minimumSourceSpacing=minDistance;
    return cloud;
  }
  const candidates = detailSampling ? new Uint32Array(width*height) : [];
  let candidateCount=0;
  const tileSize=Math.max(2,detailCellSize|0),tileColumns=Math.ceil(width/tileSize),tileRows=Math.ceil(height/tileSize);
  const tileBest=detailSampling?new Float32Array(tileColumns*tileRows):null;
  const tilePosition=detailSampling?new Uint32Array(tileColumns*tileRows):null;
  if(detailSampling){tileBest.fill(-1);tilePosition.fill(0xffffffff);}
  const maxAt=(px,py)=>{const q=(py*width+px)*4;return Math.max(pixels[q],pixels[q+1],pixels[q+2]);};
  let left=width,top=height,right=0,bottom=0;
  for (let y = 0; y < height; y += spacing) {
    for (let x = 0; x < width; x += spacing) {
      const p = (y * width + x) * 4;
      const maxChannel=Math.max(pixels[p],pixels[p+1],pixels[p+2]);
      const visibleAlpha=nearBlackCutoff===null ? pixels[p+3] : Math.round(pixels[p+3]*maxChannel/255);
      if ((nearBlackCutoff===null ? pixels[p+3] : maxChannel)>=(nearBlackCutoff===null ? alphaMin : nearBlackCutoff+1) && visibleAlpha>=alphaMin) {
        if(detailSampling){
          candidates[candidateCount++]=p;
          const edge=(Math.abs(maxChannel-maxAt(Math.max(0,x-1),y))+Math.abs(maxChannel-maxAt(Math.min(width-1,x+1),y))+Math.abs(maxChannel-maxAt(x,Math.max(0,y-1)))+Math.abs(maxChannel-maxAt(x,Math.min(height-1,y+1))))*.25;
          const score=maxChannel+edge*1.2,tile=Math.floor(y/tileSize)*tileColumns+Math.floor(x/tileSize);
          if(score>tileBest[tile]){tileBest[tile]=score;tilePosition[tile]=p;}
        }else candidates.push(p);
        left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
      }
    }
  }
  const random = seeded(seed ^ width ^ (height << 8));
  const available=detailSampling?candidateCount:candidates.length;
  const count = Math.min(limit, available);
  const points = new Array(count);
  if (count) {
    let selected;
    if(detailSampling){
      const anchors=[];for(let tile=0;tile<tilePosition.length;tile++)if(tilePosition[tile]!==0xffffffff)anchors.push(tilePosition[tile]);
      selected=anchors.length>count?Array.from({length:count},(_,i)=>anchors[Math.floor((i+.5)*anchors.length/count)]):anchors.slice();
      const used=new Set(selected),needed=count-selected.length;
      for(let i=0;i<needed;i++){
        let index=Math.floor((i+.5)*candidateCount/needed),p=candidates[index],attempts=0;
        while(used.has(p)&&attempts<candidateCount){index=(index+1)%candidateCount;p=candidates[index];attempts++;}
        if(attempts<candidateCount){selected.push(p);used.add(p);}
      }
    }else{
      selected=new Array(count);
      for(let i=0;i<count;i++){
        const from=Math.floor(i*candidates.length/count),to=Math.max(from+1,Math.floor((i+1)*candidates.length/count));
        selected[i]=candidates[Math.min(candidates.length-1,from+Math.floor(random()*(to-from)))];
      }
    }
    for (let i = 0; i < count; i++) {
      const p = selected[i];
      const maxChannel=Math.max(pixels[p],pixels[p+1],pixels[p+2]);
      const rawAlpha=nearBlackCutoff===null ? pixels[p+3] : Math.round(pixels[p+3]*maxChannel/255);
      const visibleAlpha=Math.round(255*Math.pow(rawAlpha/255,coverageGamma));
      const unmatte=nearBlackCutoff===null||maxChannel===0 ? 1 : Math.min(255,255/maxChannel);
      points[i] = { x:(p / 4) % width, y:Math.floor(p / 4 / width), r:Math.min(255,Math.round(pixels[p]*unmatte*colorGain)), g:Math.min(255,Math.round(pixels[p+1]*unmatte*colorGain)), b:Math.min(255,Math.round(pixels[p+2]*unmatte*colorGain)), alpha:visibleAlpha / 255 };
    }
  }
  const bounds=count?{left,top,width:right-left+spacing,height:bottom-top+spacing}:null;
  return normalizeSquare&&bounds
    ? makeSquareCloud(points, width, height, seed, url, bounds, squareFill)
    : makeCloud(points, width, height, seed, url, bounds);
}

export function rasterizeStableCloud(cloud, size = 1254) {
  const canvas=document.createElement('canvas');canvas.width=size;canvas.height=size;
  const ctx=canvas.getContext('2d',{alpha:true});ctx.clearRect(0,0,size,size);ctx.globalCompositeOperation='lighter';
  const leftNote=[],rightNote=[],building=[],buildingText=[],twinkle=[],leftFirework=[],rightFirework=[],leftFireworkRadius=[],rightFireworkRadius=[],centreHeadMask=new Uint8Array(cloud.count),centreHeadPoints=[];
  for(let i=0;i<cloud.count;i++){
    const nx=cloud.x[i],ny=cloud.y[i],x=(nx+.5)*size,y=(ny+.5)*size,a=cloud.alpha[i];
    const left=nx>-.42&&nx<-.30&&ny>-.275&&ny<-.125;
    const right=nx>.35&&nx<.46&&ny>-.15&&ny<.02;
    if(left)leftNote.push(i);if(right)rightNote.push(i);
    const leftBurst=((nx+.305)/.18)**2+((ny+.365)/.19)**2<=1;
    const rightBurst=((nx-.335)/.18)**2+((ny+.345)/.19)**2<=1;
    if(leftBurst){leftFirework.push(i);leftFireworkRadius.push(Math.hypot((nx+.305)/.145,(ny+.365)/.155));}
    if(rightBurst){rightFirework.push(i);rightFireworkRadius.push(Math.hypot((nx-.335)/.145,(ny+.345)/.155));}
    // Source bounds isolate the glyphs without classifying the tower frame as text.
    const textPoint=cloud.sourceX[i]>=575&&cloud.sourceX[i]<=685&&cloud.sourceY[i]>=243&&cloud.sourceY[i]<=272;
    if(nx>-.105&&nx<.105&&ny>-.49&&ny<-.27&&!textPoint)building.push(i);
    if(textPoint)buildingText.push(i);
    if(i%6===0)twinkle.push(i);
    // Side notes are drawn dynamically so their blink has a real off phase.
    if(left||right||textPoint)continue;
    const centreHead=((nx)/.14)**2+((ny+.23)/.14)**2<=1;
    if(centreHead){centreHeadMask[i]=1;centreHeadPoints.push(i);}
    const firework=leftBurst||rightBurst;
    const localHaloScale=centreHead ? .6 : firework ? .72 : 1;
    ctx.globalCompositeOperation=centreHead||firework?'source-over':'lighter';
    ctx.fillStyle=`rgb(${cloud.r[i]},${cloud.g[i]},${cloud.b[i]})`;
    ctx.globalAlpha=a*.075*localHaloScale;ctx.beginPath();ctx.arc(x,y,2.5*localHaloScale,0,TAU);ctx.fill();
    ctx.globalCompositeOperation=centreHead||firework?'source-over':'lighter';
    ctx.globalAlpha=a*(firework ? .94 : 1);
    ctx.beginPath();ctx.arc(x,y,1.5,0,TAU);ctx.fill();
  }
  cloud.finalDetails={leftNote,rightNote,building,buildingText,twinkle,leftFirework,rightFirework,leftFireworkRadius,rightFireworkRadius,centreHeadMask,centreHeadPoints};
  ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';return canvas;
}

export function textToParticles(text, { limit = 1200, seed = 41 } = {}) {
  const canvas = document.createElement('canvas'); canvas.width = 1500; canvas.height = 430;
  const ctx = canvas.getContext('2d', { willReadFrequently:true });
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 290px "Manrope", "Segoe UI Variable", "Segoe UI", Arial, sans-serif';
  let size = 290;
  while (ctx.measureText(text).width > 1320 && size > 120) { size -= 5; ctx.font = `700 ${size}px "Manrope", "Segoe UI Variable", "Segoe UI", Arial, sans-serif`; }
  ctx.fillStyle = '#fff'; ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const points = [];
  for (let y = 8; y < canvas.height - 8; y += 3) for (let x = 8; x < canvas.width - 8; x += 3) {
    const p = (y * canvas.width + x) * 4, a = image.data[p+3];
    if (a > 60) {
      points.push({ x,y,alpha:a/255 });
    }
  }
  const random = seeded(seed), colorRandom = seeded(seed + 101), count = Math.min(limit, points.length), selected = new Array(count);
  const palette = [[92,214,255],[112,154,255],[190,150,255],[255,202,120],[112,220,238]];
  const minX = points.reduce((min, point) => Math.min(min, point.x), canvas.width);
  const maxX = points.reduce((max, point) => Math.max(max, point.x), 0);
  for (let i = 0; i < count; i++) {
    const from = Math.floor(i * points.length / count), to = Math.max(from+1, Math.floor((i+1)*points.length/count));
    const point = points[from + Math.floor(random() * (to-from))];
    const position = ((point.x - minX) / Math.max(1,maxX-minX)) * (palette.length-1);
    const band = Math.min(palette.length-2,Math.floor(position)), blend = position-band;
    const color = palette[band].map((channel,index) => Math.round(channel+(palette[band+1][index]-channel)*blend));
    if(colorRandom()<.14){color[0]=255;color[1]=248;color[2]=226;}
    selected[i] = {...point,r:color[0],g:color[1],b:color[2]};
  }
  return makeCloud(selected, canvas.width, canvas.height, seed, 'generated text mask');
}

export function logoLayout(width, height, clouds) {
  const gap = width * (width >= 1000 ? .024 : .02);
  const sideMargin = Math.max(12, width * .04);
  const region = Math.max(1, Math.min(width * (width >= 1000 ? .18 : .20), height * .32, (width - sideMargin * 2 - gap * 2) / 3));
  const rowWidth = region * 3 + gap * 2;
  const left = (width - rowWidth) / 2;
  const outerPush = Math.min(width * .04, gap * 1.6);
  return clouds.map((cloud, index) => {
    const offset = index === 0 ? -outerPush : index === 2 ? outerPush : 0;
    return { cx:left + index * (region + gap) + region/2 + offset, cy:height*.47, w:region, h:region };
  });
}

export function finalArtworkBox(width, height, aspect = 1) {
  const narrow = width < 640;
  const reserve = narrow ? Math.max(184, height * .235) : Math.max(220, height * .22);
  const top = Math.max(16, height * .015);
  const area = Math.max(80, height - reserve - top);
  const h = Math.min(height * (narrow ? .57 : .72), area * .98, width * (narrow ? .96 : .9) / aspect);
  const w = h * aspect;
  return { cx:width/2, cy:top + h/2, w,h };
}

export function easeInOutCubic(t) { t = Math.max(0, Math.min(1, t)); return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2; }
export function easeOutCubic(t) { t = Math.max(0, Math.min(1, t)); return 1 - Math.pow(1-t, 3); }
export function smoothstep(t) { t = Math.max(0, Math.min(1, t)); return t*t*(3-2*t); }
export function unit(value) { return Math.max(0, Math.min(1, value)); }
export function hash01(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); }

export function fibonacciSphere(count) {
  const x=new Float32Array(count),y=new Float32Array(count),z=new Float32Array(count);
  const goldenAngle=Math.PI*(3-Math.sqrt(5));
  for(let i=0;i<count;i++){
    const vertical=1-2*(i+.5)/count;
    const radial=Math.sqrt(Math.max(0,1-vertical*vertical));
    const angle=i*goldenAngle;
    x[i]=Math.cos(angle)*radial;y[i]=vertical;z[i]=Math.sin(angle)*radial;
  }
  return {count,x,y,z};
}

export function projectSpherePoint(sphere,index,cx,cy,radius,yaw,pitch,out) {
  const cosYaw=Math.cos(yaw),sinYaw=Math.sin(yaw),cosPitch=Math.cos(pitch),sinPitch=Math.sin(pitch);
  const x=sphere.x[index],y=sphere.y[index],z=sphere.z[index];
  const rotatedX=x*cosYaw+z*sinYaw,rotatedZ=-x*sinYaw+z*cosYaw;
  const rotatedY=y*cosPitch-rotatedZ*sinPitch,depthZ=y*sinPitch+rotatedZ*cosPitch;
  const depth=(depthZ+1)*.5;
  const perspective=3.35/(3.9-depthZ);
  out.x=cx+rotatedX*radius*perspective;
  out.y=cy+rotatedY*radius*perspective;
  out.depth=depth;
  out.scale=.74+depth*.38;
  return out;
}
