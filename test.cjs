const fs=require('fs');
global.ClipperLib=require('./dist/vendor/clipper.js');global.earcut=require('./dist/vendor/earcut.min.js');
require('./dist/geometry.js');require('./dist/examples.js');
const sample=Geo.trace([1,1,1,1,0,1,1,1,1],3,3,{x:0,y:0,w:3,h:3},0);
console.log('areas',sample.map(l=>ClipperLib.Clipper.Area(l.map(([X,Y])=>({X,Y})))));
for(const key of ['butterfly','heart','led','blank','double','photo'])for(const mode of ['raised','channel']){
 const s=Examples.examples(key==='double'?'led':key);s.mode=mode;
 if(key==='double')s.sides[1].ops=[{type:'line',pts:[[10,14],[10,24],[40,24]]}];
 if(key==='photo'){s.sides[0]={ops:[],image:{auto:true},paths:Geo.trace([1,1,1,1,0,1,1,1,1],3,3,{x:10,y:10,w:21,h:22},0)};}
 const g=Geo.make(s);
 try{
 let mesh=Geo.mesh(g.slices,g.h);
 console.log(key,mode,g.count,g.drills.length,mesh.length);
 if(process.argv[2])fs.writeFileSync(process.argv[2]+'/'+key+'-'+mode+'.stl',Geo.stl(mesh));
 if(g.count){for(let sl of g.slices) Geo.mesh([sl],g.h);
 if(mode==='channel')Geo.mesh(Geo.press(g,0,.2),g.h);}
 }catch(e){console.log('FAIL',key,mode,e.message);process.exitCode=1}
}
