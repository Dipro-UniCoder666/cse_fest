export function cameraZoom(scene, elapsed) {
  if (scene === 'logos') return 1.012 + .012*Math.sin(elapsed*.21);
  if (scene === 'converge') return 1.02 - .09*Math.min(1,elapsed/5);
  if (scene === 'portal') return .93 + .024*Math.sin(elapsed*1.5);
  if (scene === 'reveal') return .95 + .10*Math.min(1,elapsed/5);
  if (scene === 'burst') return 1.05 - .15*Math.min(1,elapsed/5.5);
  return 1;
}

export function applyCamera(ctx,width,height,zoom){
  ctx.translate(width/2,height/2);ctx.scale(zoom,zoom);ctx.translate(-width/2,-height/2);
}
