// Execute com Node.js 18 ou mais recente. Usa apenas as bibliotecas locais.
const assert=require('node:assert/strict');
global.ClipperLib=require('./dist/vendor/clipper.js');
global.earcut=require('./dist/vendor/earcut.min.js');
for(const file of ['geometry','examples','caixa'])require('./dist/'+file+'.js');

function model(s,updates={}){
  const g=Geo.make(s);
  s.box={...Caixa.defaults(s),...updates};
  return Caixa.build(s,g);
}
function near(a,b){assert(Math.abs(a-b)<.001,a+' ≠ '+b);}
function solid(c){
  assert.deepEqual(c.issues,[]);
  const bytes=Caixa.output(c);
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const count=view.getUint32(80,true);
  assert.equal(bytes.length,84+count*50);
  // Cada aresta do STL deve aparecer duas vezes em sentidos opostos.
  const vertices=new Map(),edges=new Map();
  function vertex(offset){
    const key=[0,4,8].map(d=>view.getFloat32(offset+d,true)).join(',');
    if(!vertices.has(key))vertices.set(key,vertices.size);
    return vertices.get(key);
  }
  for(let pos=96;pos<bytes.length;pos+=50){
    const tri=[0,12,24].map(d=>vertex(pos+d));
    assert.equal(new Set(tri).size,3);
    for(let i=0;i<3;i++){
      const a=tri[i],b=tri[(i+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
      const old=edges.get(key)||[];
      old.push(Math.sign(a-b));edges.set(key,old);
    }
  }
  for(const v of edges.values()){assert.equal(v.length,2);assert.equal(v[0],-v[1]);}
  assert.equal(vertices.size-edges.size+count,2-2*(2*c.slots+Number(!!c.port)));
}
for(const id of ['led','heart','butterfly']){
  const s=Examples.examples(id),c=model(s);
  solid(c);near(c.W,s.w+4.6);near(c.H,s.h+4.6);
  near(c.Z,31.2);near(c.boreDepth,12);
  for(const [i,[x,y]] of c.axes.entries()){
    const [u,v,d]=Geo.make(s).drills[i];near(x-c.inset,u);near(y-c.inset,v);near(d,3.2);
  }
  assert.equal(c.vents.length,c.slots*2);
  assert.deepEqual(c.ventSides,['left','right']);
  assert.equal(c.port.width,18);
}
for(const side of ['front','back','right','left']){
  const c=model(Examples.blank(),{side,shift:8,bottom:4,portW:15,portH:8,wall:2.5,gap:.45});
  solid(c);
  assert(!c.ventSides.includes(side));
  near(c.port.z0,6.5);near(c.port.z1,14.5);
  const half=['front','back'].includes(side)?c.W/2:c.H/2;
  near(c.port.middle,half+(['right','back'].includes(side)?-8:8));
}
solid(model(Examples.blank(),{port:false}));
solid(model({...Examples.blank(),radius:12,w:24,h:24,base:1},{depth:12,wall:1.6,gap:.1}));
solid(model({...Examples.blank(),radius:.1,w:240,h:240},{depth:100,slots:24,slotWidth:5,wall:4,portW:220}));
assert.throws(()=>Caixa.output(model(Examples.blank(),{portW:90})),/pilar/);
assert.throws(()=>Caixa.output(model(Examples.blank(),{portH:24})),/assento/);
assert.throws(()=>model(Examples.blank(),{slots:0}),/limites/);
assert.throws(()=>model({...Examples.blank(),mount:false}),/fixação/);
const s=Examples.blank();
s.sides[0].ops=[{type:'hole',x:2,y:2,drill:1}];
assert.throws(()=>Caixa.output(model(s)),/apoio/);
s.sides[0].ops=[];
s.sides[1].ops=[{type:'dot',x:3,y:3,d:2.5}];
assert.throws(()=>Caixa.output(model(s)),/relevo/);
s.sides[1].ops[0].x=35;
const verso=model(s);solid(verso);near(verso.lidZ,verso.seat-s.dz);
s.mode='channel';const canal=model(s);solid(canal);near(canal.lidZ,canal.seat);
console.log('Caixa verificada. Encaixe, pilares, malhas, janelas, respiros e conflitos.');
