const TAU = Math.PI * 2;
const palette = [[255,175,98],[255,90,139],[112,175,255],[204,127,255],[255,222,150],[103,226,211]];
const paletteStyles = palette.map(color => `rgb(${color.join(',')})`);
const random = (min,max) => min + Math.random()*(max-min);

export class Fireworks {
  constructor() { this.shells=[]; this.sparks=[]; this.lastLaunch=0; this.nextSide=0; }
  launch(width,height,now,options={}) {
    const side=this.nextSide;
    this.nextSide=1-side;
    const sideBurst=Math.random()<.8;
    const x=sideBurst
      ?side===0?random(width*.055,width*.23):random(width*.77,width*.945)
      :random(width*.24,width*.76);
    const y=random(height*.1,height*.68);
    const colorIndex=Math.floor(Math.random()*palette.length),colorStyle=paletteStyles[colorIndex];
    const radius=Math.min(options.large?random(110,155):random(95,138),width*.14,height*.25);
    this.shells.push({x,y,radius,colorStyle,age:0,life:random(.5,.8),seed:random(0,TAU),count:Math.floor(random(78,125))});
    this.lastLaunch=now;
  }
  update(dt,width,height,now,{active=false,intensity=1}={}) {
    if (active && now-this.lastLaunch > random(430,740)/Math.max(.75,intensity) && this.shells.length<8) this.launch(width,height,now);
    for(let i=this.shells.length-1;i>=0;i--){
      const s=this.shells[i];s.age+=dt;
      if(s.age>=s.life){
        for(let k=0;k<s.count;k++){
          const a=s.seed+TAU*k/s.count+random(-.045,.045), speed=random(.25,.68)*s.radius*1.4;
          this.sparks.push({x:s.x,y:s.y,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,age:0,life:random(.65,1.15),colorStyle:s.colorStyle,phase:random(0,TAU)});
        }
        this.shells.splice(i,1);
      }
    }
    for(let i=this.sparks.length-1;i>=0;i--){
      const p=this.sparks[i];p.age+=dt;
      if(p.age>=p.life){this.sparks.splice(i,1);continue;}
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=Math.pow(.985,dt*60);p.vy=(p.vy+26*dt)*Math.pow(.989,dt*60);
    }
  }
  draw(ctx,now,{dim=1}={}) {
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(const s of this.shells){
      const u=s.age/s.life, r=s.radius*(.2+.8*u), a=(1-u)*.8*dim;
      ctx.fillStyle=s.colorStyle;ctx.globalAlpha=a;ctx.beginPath();ctx.arc(s.x,s.y,1.8+2*u,0,TAU);ctx.fill();
      ctx.globalAlpha=a*.18;ctx.strokeStyle=s.colorStyle;ctx.lineWidth=1;ctx.beginPath();ctx.arc(s.x,s.y,r,0,TAU);ctx.stroke();
    }
    for(const p of this.sparks){
      const u=p.age/p.life,a=Math.pow(1-u,1.4)*(.5+.5*Math.sin(now*.018+p.phase))*dim;
      ctx.fillStyle=p.colorStyle;ctx.globalAlpha=a;ctx.beginPath();ctx.arc(p.x,p.y,1.05+1.4*(1-u),0,TAU);ctx.fill();
    }
    ctx.restore();
  }
  clear(){this.shells.length=0;this.sparks.length=0;this.lastLaunch=0;this.nextSide=0;}
}
