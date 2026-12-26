// Trial of the room finder of spec 13 § 3.2, tried on the owner's drawings (§ 12): wall and door layers → a grid → regions → the region of a point. Not used by the app.
// prepare(mupdf, bytes, page, height) once per page (null — the drawing has no wall layers), regionOf(prepared, pos), judge(prepared, region) → 'room' or the reason for a fixed piece.
export const WALL=/WALL|GLAZ|COLS|COLUMN/i; export const NOTWALL=/CWMG|PATT-SITE/i; export const DOOR=/DOOR/i; export const IDEN=/AREA-IDEN|ROOM/i;
export function prepare(mupdf,bytes,pi,u,{cells=6}={}) {
  const T={}; let t=performance.now(); const lap=(k)=>{const n=performance.now();T[k]=Math.round(n-t);t=n};
  const d=mupdf.Document.openDocument(bytes,'application/pdf').asPDF(); let walls=0,doors=0; const vis=[];
  for(let i=0;i<d.countLayers();i++){const n=d.getLayerName(i);const w=WALL.test(n)&&!NOTWALL.test(n);const o=DOOR.test(n)&&!/TXT|TEXT/i.test(n);vis.push(d.isLayerVisible(i));if(w)walls++;if(o)doors++;d.setLayerVisible(i,(w||o)&&vis[i]);}
  if(!walls) return null; lap('open');
  const pg=d.loadPage(pi); const b=pg.getBounds(); const z=cells/u; const W=Math.ceil((b[2]-b[0])*z),H=Math.ceil((b[3]-b[1])*z);
  // draw only what is inside a visible layer: content outside any layer is dropped by a filter device
  const pm=new mupdf.Pixmap(mupdf.ColorSpace.DeviceGray,[0,0,W,H],false); pm.clear(255); const dv=new mupdf.DrawDevice(mupdf.Matrix.identity,pm); const M=mupdf.Matrix.scale(z,z);
  let depth=0; const f=new mupdf.Device({fillPath(p,e,m,cs,c,a){if(depth)dv.fillPath(p,e,m,mupdf.ColorSpace.DeviceGray,[0],1)},strokePath(p,s,m,cs,c,a){if(depth)dv.strokePath(p,s,m,mupdf.ColorSpace.DeviceGray,[0],1)},beginLayer(){depth++},endLayer(){depth--}});
  pg.run(f,M); f.close(); dv.close(); lap('render');
  const px=pm.getPixels(); const st=pm.getStride(); const ink=new Uint8Array(W*H); for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(px[y*st+x]<235)ink[y*W+x]=1;
  // dilate by 1 cell in both directions: hairline leaks between a wall end and a door frame
  const m=new Uint8Array(W*H); for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;if(ink[i]||ink[i-1]||ink[i+1]||ink[i-W]||ink[i+W])m[i]=1} lap('mask');
  // regions
  const R=new Int32Array(W*H); const reg=[null]; const stack=new Int32Array(W*H);
  for(let s=0;s<W*H;s++){ if(m[s]||R[s])continue; const id=reg.length; let sp=0,n=0,x0=W,x1=0,y0=H,y1=0; stack[sp++]=s;R[s]=id; while(sp){const i=stack[--sp];n++;const x=i%W,y=(i/W)|0;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y; if(x>0&&!m[i-1]&&!R[i-1]){R[i-1]=id;stack[sp++]=i-1} if(x<W-1&&!m[i+1]&&!R[i+1]){R[i+1]=id;stack[sp++]=i+1} if(y>0&&!m[i-W]&&!R[i-W]){R[i-W]=id;stack[sp++]=i-W} if(y<H-1&&!m[i+W]&&!R[i+W]){R[i+W]=id;stack[sp++]=i+W}} reg.push({id,n,x0,y0,x1:x1+1,y1:y1+1}); }
  lap('regions');
  return {W,H,z,u,cells,R,reg,T,w:b[2]-b[0],h:b[3]-b[1],walls,doors};
}
export const LIM={minArea:40,maxSide:62,maxLong:48,fill:0.45,fixW:35,fixH:27,pad:2.5};
export function regionOf(P,pos,L=LIM){ const {W,H,z,R,reg,cells}=P; const c2=cells*cells; const w=(pos.w||8),h=(pos.h||8);
  for(const grow of [0,1,2]){ const g=grow*P.u; const x0=Math.max(0,Math.floor((pos.x-w/2-g)*z)),x1=Math.min(W-1,Math.ceil((pos.x+w/2+g)*z)),y0=Math.max(0,Math.floor((pos.y-h/2-g)*z)),y1=Math.min(H-1,Math.ceil((pos.y+h/2+g)*z)); const cnt=new Map(); let tot=0;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const r=R[y*W+x];if(r&&reg[r].n/c2>=L.minArea){cnt.set(r,(cnt.get(r)||0)+1)}tot++}
    const best=[...cnt].sort((a,b)=>b[1]-a[1])[0]; if(best&&best[1]/tot>=0.3) return reg[best[0]]; }
  return null; }
export function judge(P,r,L=LIM){ if(!r) return 'none'; const c=P.cells; const w=(r.x1-r.x0)/c,h=(r.y1-r.y0)/c; const long=Math.max(w,h),short=Math.min(w,h); if(long>L.maxSide) return 'big'; if(r.n/c/c/(w*h)<L.fill) return 'thin'; if(long>30&&long/short>5) return 'corridor'; return 'room'; }
