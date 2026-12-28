/* CircuITO | desenho em mm, inteiros de 1 µm nas operações poligonais.
   As duas faces compartilham o mesmo referencial da frente. */
(function(root){
'use strict';
const C=root.ClipperLib, S=1000, tau=Math.PI*2;
const P=(x,y)=>({X:Math.round(x*S),Y:Math.round(y*S)});
function arc(x,y,r,a,b,n=12){
  return Array.from({length:n+1},(_,i)=>P(x+r*Math.cos(a+(b-a)*i/n),y+r*Math.sin(a+(b-a)*i/n)));
}
const disk=(x,y,r)=>arc(x,y,r,0,tau,40).slice(0,-1);
function rect(w,h,r,m=0){
  r=Math.max(.05,Math.min(r-m,w/2-m,h/2-m));
  return [[w-m-r,m+r],[w-m-r,h-m-r],[m+r,h-m-r],[m+r,m+r]]
    .flatMap(([x,y],i)=>arc(x,y,r,(i-1)*tau/4,i*tau/4));
}
function clip(a,b=[],mode=1,tree=false){
  if(!a.length&&!tree&&mode!==1)return [];
  const cc=new C.Clipper(C.Clipper.ioStrictlySimple);
  cc.AddPaths(a,0,true);if(b.length)cc.AddPaths(b,1,true);
  const out=tree?new C.PolyTree():[];
  cc.Execute(mode,out,1,1);
  return out;
}
const uni=a=>clip(a), sub=(a,b)=>b.length?clip(a,b,2):a, inter=(a,b)=>clip(a,b,0);
function offset(polys,delta,open=false){
  if(!polys.length||!delta)return polys;
  const co=new C.ClipperOffset(2,12), out=[];
  co.AddPaths(polys,C.JoinType.jtRound,open?C.EndType.etOpenRound:C.EndType.etClosedPolygon);
  co.Execute(out,delta*S);return out;
}
const stroke=(points,width)=>points.length===1?[disk(...points[0],width/2)]:offset([points.map(pt=>P(...pt))],width/2,true);
function pair(op) {
  const a=op.angle*Math.PI/180, dx=op.pitch*Math.cos(a)/2,dy=op.pitch*Math.sin(a)/2;
  return [[op.x-dx,op.y-dy],[op.x+dx,op.y+dy]];
}
const mountMargin=radius=>Math.max(4.5,radius*.38+2.4);
function make(state) {
  const {w,h,radius,base,dz,mode,sides}=state;
  const outline=rect(w,h,radius),safe=[rect(w,h,radius,1.2)];
  const drills=[],warnings=[],areas=[], raw=[];
  const addHole=(x,y,d)=>{
    const circle=disk(x,y,d/2);
    if(!circle.every(p=>C.Clipper.PointInPolygon(p,outline)===1)) throw Error('Há um furo fora da placa. Desfaça ou afaste-o da borda.');
    if(drills.some(q=>Math.hypot(q[0]-x,q[1]-y)<(d+q[2])/2+.08))throw Error('Há furos sobrepostos. Remova um deles ou reduza o diâmetro.');
    drills.push([x,y,d,circle]);
  };
  if(state.mount){
    const m=mountMargin(radius);
    for(const x of [m,w-m])for(const y of [m,h-m])addHole(x,y,3.2);
  }
  for(const side of sides){
    let area=[],batch=[];
    function flush(){
      if(batch.length)area=uni([...area,...batch]);
      batch=[];
    }
    if(side.image?.auto && side.paths?.length){
      let a=side.paths.map(loop=>loop.map(([x,y])=>P(x,y)));
      a=uni(a);
      if(side.image.grow)a=offset(a,side.image.grow);
      area=a;
    }
    for(const op of side.ops){
      const width=op.width||state.width;
      if(op.type==='line') {
        batch.push(...stroke(op.pts,width));
      }else if(op.type==='cut'){
        flush();area=sub(area,stroke(op.pts,width));
      }else if(op.type==='dot')batch.push(disk(op.x,op.y,op.d/2));
      else if(op.type==='ring'){
        batch.push(...sub([disk(op.x,op.y,op.d/2)],[disk(op.x,op.y,op.d/2-op.t)]));
      }else if(op.type==='pad'||op.type==='hole'){
        addHole(op.x,op.y,op.drill);
        if(op.type==='pad')batch.push(disk(op.x,op.y,op.d/2));
      }else if(op.type==='pair'){
        const pts=pair(op);
        flush();
        // O recorte interrompe o condutor sob o componente.
        const v=pts.map(q=>q.map((k,i)=>k*.38+[op.x,op.y][i]*.62));
        area=sub(area,stroke(v,Math.max(2.4,state.width+.8,op.d)));
        for(const [x,y] of pts){addHole(x,y,op.drill);batch.push(disk(x,y,op.d/2));}
      }
    }
    flush();
    if(area.length&&sub(area,safe).length)warnings.push('Traços na borda foram recortados com margem de 1,2 mm.');
    raw.push(inter(area,safe));
  }
  const holes=drills.map(q=>q[3]),plate=sub([outline],holes);
  for(const a of raw)areas.push(sub(a,holes));
  const active=areas.map(a=>a.length>0), raised=mode==='raised';
  const extras=active.map(v=>v?dz:0),thickness=base+(raised?extras[0]+extras[1]:0);
  const coreMin=extras[1],coreMax=thickness-extras[0];
  if(coreMax-coreMin<.79)throw Error('Aumente a espessura da base ou reduza a profundidade. Deixe pelo menos 0,8 mm de núcleo.');
  const slices=[{p:plate,z0:coreMin,z1:coreMax,kind:'base'}];
  const rest=areas.map(a=>sub(plate,a));
  if(active[0])slices.push({p:raised?areas[0]:rest[0],z0:coreMax,z1:thickness,kind:'front'});
  if(active[1])slices.unshift({p:raised?areas[1]:rest[1],z0:0,z1:coreMin,kind:'back'});
  const count=areas.flat().filter(p=>C.Clipper.Area(p)>0).length;
  if(areas.flat().reduce((a,p)=>a+p.length,0)>45000)throw Error('Muitos detalhes. Limpe a imagem ou ajuste o contraste.');
  if(!count)warnings.push('Placa sem trilhas. Adicione traços no editor 2D ou use a extração automática.');
  if(active[1]&&raised)warnings.push('Há relevo no verso. Prefira canais ou avalie os suportes no fatiador.');
  return {w,h,base,dz,mode,raised,outline,holes,drills,plate,rest,areas,raw,active,slices,coreMin,coreMax,thickness,count,warnings:[...new Set(warnings)]};
}
// Vetorização por marching squares com borda branca e ilhas diagonais separadas.
function trace(mask,w,h,box,clean=3) {
  const stride=2*w+4, next=new Map();
  const samples=[[0,-1],[1,0],[0,1],[-1,0]];
  const rules=[[],[3,0],[0,1],[3,1],[1,2],[3,0,1,2],[0,2],[3,2],[2,3],[2,0],[0,1,2,3],[2,1],[1,3],[1,0],[0,3],[]];
  function on(x,y){return x>=0&&y>=0&&x<w&&y<h?mask[y*w+x]:0;}
  for(let y=0;y<=h;y++)for(let x=0;x<=w;x++){
    let code=on(x-1,y-1)+2*on(x,y-1)+4*on(x,y)+8*on(x-1,y);
    const rule=rules[code];if(!rule.length)continue;
    const id=i=>(2*y+1+samples[i][1])*stride+2*x+1+samples[i][0];
    for(let k=0;k<rule.length;k+=2)next.set(id(rule[k]),id(rule[k+1]));
  }
  if(next.size>95000)throw Error('Muitos contornos. Recorte a foto ou ajuste o limiar.');
  const loops=[];
  const toPoint=k=>[(k%stride-1)/2,((k-k%stride)/stride-1)/2];
  const begins=[...next.keys()];
  for(const b of begins){
    if(!next.has(b))continue;
    const path=[];let k=b;
    do {let n=next.get(k);if(n===undefined)throw Error('Contorno incompleto. Tente outro limiar.');
      path.push(toPoint(k));next.delete(k);k=n;
    }while(k!==b);
    let ar=0;
    path.forEach(([x,y],i)=>{let [u,v]=path[(i+1)%path.length];ar+=x*v-u*y;});
    if(Math.abs(ar)<2*clean)continue;
    // As bordas externas vêm no sentido negativo em coordenadas de tela.
    let p=C.Clipper.CleanPolygon(path.reverse().map(([x,y])=>P(box.x+x*box.w/w,box.y+y*box.h/h)),Math.min(.07,.37*box.w/w)*S);
    if(p.length>=3)loops.push(p.map(q=>[q.X/S,q.Y/S]));
    if(loops.length>1200)throw Error('Muitas ilhas. Aumente a limpeza da foto.');
  }
  return loops;
}
// Triangula tampas com furos, repondo vértices que o earcut pode ignorar
// quando vários furos têm pontos alinhados. Não deixe arestas em T no STL.
function mesh(slices,h){
  const triangles=[];
  const point=(p,z)=>[p.X/S,h-p.Y/S,z];
  const emit=(a,b,c)=>triangles.push([a,b,c]);
  function cap(paths,z,up){
    if(!paths.length)return;
    const tree=clip(paths,[],1,true);
    function visit(node){
      const loops=[node.Contour(),...node.Childs().map(q=>q.Contour())], verts=loops.flat();
      const starts=[];let n=0;
      for(const l of loops){if(n)starts.push(n);n+=l.length;}
      const flat=verts.flatMap(q=>[q.X,q.Y]), idx=root.earcut(flat,starts);
      const boundary=new Set();
      let j=0;
      for(const l of loops){for(let i=0;i<l.length;i++){let a=j+i,b=j+(i+1)%l.length;boundary.add(Math.min(a,b)*n+Math.max(a,b));}j+=l.length;}
      const key=(a,b)=>Math.min(a,b)*n+Math.max(a,b);
      const seen=new Set();
      for(let i=0;i<idx.length;i+=3)for(let e=0;e<3;e++){
        const k=key(idx[i+e],idx[i+(e+1)%3]);if(seen.has(k))seen.delete(k);else seen.add(k);
      }
      const long=new Set([...seen].filter(k=>!boundary.has(k)));
      function add(a,b,c){
        for(const [i,j,k] of [[a,b,c],[b,c,a],[c,a,b]]){
          if(!long.has(key(i,j)))continue;
          const A=verts[i],B=verts[j],dx=B.X-A.X,dy=B.Y-A.Y;
          for(let v=0;v<n;v++){
            if(v===i||v===j||v===k)continue;
            const u=verts[v].X-A.X,r=verts[v].Y-A.Y;
            if(u*dy===r*dx&&u*(u-dx)+r*(r-dy)<0){
              if(!boundary.has(key(i,v)))long.add(key(i,v));
              if(!boundary.has(key(v,j)))long.add(key(v,j));
              add(i,v,k);add(v,j,k);return;
            }
          }
        }
        const [p,q,r]=[a,b,c].map(i=>point(verts[i],z));
        const nz=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
        if(nz)emit(p,...((nz>0)===up?[q,r]:[r,q]));
      }
      for(let i=0;i<idx.length;i+=3)add(idx[i],idx[i+1],idx[i+2]);
      for(const child of node.Childs())child.Childs().forEach(visit);
    }
    tree.Childs().forEach(visit);
  }
  for(let i=0;i<slices.length;i++){
    const {p,z0,z1}=slices[i];
    cap(i?sub(p,slices[i-1].p):p,z0,false);
    cap(i+1<slices.length?sub(p,slices[i+1].p):p,z1,true);
    for(const loop of p)loop.forEach((a,j)=>{
      const b=loop[(j+1)%loop.length];
      const A=point(a,z0),B=point(b,z0),D=point(a,z1),E=point(b,z1);
      emit(A,D,E);emit(A,E,B);
    });
  }
  // Corrige juntas horizontais quando um furo intercepta a borda de uma trilha.
  return repair(triangles);
}
function repair(triangles){
  const points=[],ids=new Map(),edges=new Map();
  const id=p=>{const key=p.map(v=>Math.round(v*S)).join(',');if(!ids.has(key)){ids.set(key,points.length);points.push(p);}return ids.get(key);};
  function edge(a,b){return Math.min(a,b)*1000000+Math.max(a,b);}
  function register(a,b){
    const k=edge(a,b);
    if(edges.has(k)){
      if(edges.get(k)!==(a<b?-1:1))throw Error('Contato pontual entre trilhas. Afaste ou una os traços.');
      edges.delete(k);
    }else edges.set(k,a<b?1:-1);
  }
  const inds=triangles.map(t=>t.map(id));
  for(const [a,b,c] of inds){register(a,b);register(b,c);register(c,a);}
  if(!edges.size)return triangles;
  const open=new Set();
  for(const k of edges.keys()){open.add(Math.floor(k/1000000));open.add(k%1000000);}
  if(open.size>1400)throw Error('Muitas interseções de borda. Simplifique o desenho.');
  const out=[];
  function split(a,b,c){
    for(const [i,j,k] of [[a,b,c],[b,c,a],[c,a,b]]){
      if(!edges.has(edge(i,j)))continue;
      const A=points[i],B=points[j];
      if(A[2]!==B[2])continue;
      for(const v of open){
        if(i===v||j===v||k===v)continue;
        const V=points[v];if(V[2]!==A[2])continue;
        const dx=V[0]-A[0],dy=V[1]-A[1],ux=V[0]-B[0],uy=V[1]-B[1];
        if(Math.abs(dx*uy-dy*ux)<1e-8&&dx*ux+dy*uy<0){
          edges.set(edge(i,v),1);edges.set(edge(v,j),1);
          split(i,v,k);split(v,j,k);return;
        }
      }
    }
    out.push([points[a],points[b],points[c]]);
  }
  for(const t of inds)split(...t);
  edges.clear();
  for(const t of out){const [a,b,c]=t.map(id);register(a,b);register(b,c);register(c,a);}
  if(edges.size)throw Error('Não foi possível fechar a malha. Afaste furos das bordas das trilhas e ajuste a largura.');
  return out;
}
function stl(tris){
  const bytes=new Uint8Array(84+50*tris.length), view=new DataView(bytes.buffer);
  bytes.set(new TextEncoder().encode('CircuITO - Wil / Fab Lab Livre SP | mm'));
  view.setUint32(80,tris.length,true);
  let pos=84;
  for(const [a,b,c] of tris){
    let [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((val,i)=>val-a[i]);
    const n=[y*w-z*v,z*u-x*w,x*v-y*u],len=Math.hypot(...n);
    if(!len)throw Error('Face degenerada. Ajuste as trilhas.');
    for(const val of [...n.map(q=>q/len),...a,...b,...c]){
      view.setFloat32(pos,val,true);pos+=4;
    }
    pos+=2;
  }
  return bytes;
}
function press(g,side,gap){
  const tool=offset(g.raw[side],-gap);
  if(!tool.length)return null;
  const flip=ps=>ps.map(l=>l.map(q=>({X:side?q.X:Math.round(g.w*S)-q.X,Y:q.Y})).reverse()).map(l=>side?l.reverse():l);
  const support=flip([g.outline]);
  return [{p:support,z0:0,z1:2.4},{p:flip(tool),z0:2.4,z1:2.4+g.dz}];
}
root.Geo={mountMargin,rect,disk,inter,make,mesh,stl,press,trace,pair,stroke,uni,sub,offset};
})(globalThis);
