function score(source, evidence) {
  if (!apiBase) throw Error("Run Start-API.cmd and open the local FastAPI site.");
  ctx.imageSmoothingQuality = "high";
  ctx.clearRect(0, 0, 224, 224);
  ctx.drawImage(source, 0, 0, 224, 224);
  const base = ctx.getImageData(0,0,224,224).data;
  if (!evidence || evidence.document || evidence.face) return predictFrame(base,evidence);
  const w=source.videoWidth||source.naturalWidth||source.width;
  const h=source.videoHeight||source.naturalHeight||source.height;
  const side=Math.min(w,h)*384/440;
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=384;
  const g=canvas.getContext("2d");
  g.imageSmoothingEnabled=true;
  g.imageSmoothingQuality="low";
  g.drawImage(source,(w-side)/2,(h-side)/2,side,side,0,0,384,384);
  const pair=new Uint8Array(base.length+384*384*4);
  pair.set(base);
  pair.set(g.getImageData(0,0,384,384).data,base.length);
  return predictFrame(pair,evidence);
}
