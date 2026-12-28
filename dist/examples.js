(function(root){
function blank(name='Minha placa',w=100,h=76){
  return {version:1,name,w,h,base:2.4,radius:5,dz:.6,width:1.8,mode:'raised',color:'#108577',mount:true,sides:[{ops:[]},{ops:[]}]};
}
function examples(id){
 const s=blank(),ops=s.sides[0].ops;
 const line=(pts,width)=>ops.push({type:'line',pts,width});
 const pad=(x,y,d=4,drill=1.25)=>ops.push({type:'pad',x,y,d,drill});
 const dot=(x,y,d=3)=>ops.push({type:'dot',x,y,d});
 if(id==='butterfly'){
  s.name='Borboleta';
  for(let sign of [-1,1]){
    const x=a=>50+sign*a;
    const wire=(pts,t=0)=>line(pts.map(([a,b])=>[x(a),b]),t);
    const end=(a,b,d=4.3,r=1.35)=>pad(x(a),b,d,r);
    // Contornos das asas e ramificações internas
    wire([[4,32],[4,27],[22,9],[37,9],[42,14],[42,26],[32,36],[23,36]]);
    wire([[4,38],[9,38],[15,32],[30,32],[38,24],[38,16],[35,13],[26,13]]);
    wire([[8,32],[8,29],[20,17],[31,17]]);
    wire([[14,28],[21,21],[26,21]],1.45);
    wire([[28,25],[25,28],[21,28]],1.45);
    wire([[5,44],[12,44],[16,40],[31,40],[37,46],[37,56],[29,64],[19,64],[7,52],[7,50]]);
    wire([[13,48],[17,44],[29,44],[33,48],[33,54],[27,60],[21,60],[15,54]]);
    wire([[19,49],[25,49],[28,52],[25,55]],1.55);
    wire([[4,56],[4,60],[11,67]],1.5);
    wire([[2,21],[2,15],[10,7]],1.6);
    [[23,36],[26,13],[31,17],[8,32],[26,21,3.5,1.1],[14,28,3.6,1.1],[28,25,3.6,1.1],[21,28,3.5,1.1],
     [7,50,3.9],[13,48,3.8],[15,54,3.7],[19,49,3.7],[25,55,3.7],[11,67,3.7],[10,7,4.4]].forEach(t=>end(...t));
    for(const [a,b] of [[42,35],[42,40],[43,45],[34,65],[38,61],[16,8]])dot(x(a),b,1.8);
  }
  pad(50,22,6,2);
  line([[50,28],[50,49]],4.1);
  for(let y=30;y<=48;y+=6)pad(50,y,5,1.5);
  line([[50,53],[50,62]],2.2);pad(50,63,4.5);dot(50,68,2.2);
 }else if(id==='led'){
  Object.assign(s,{w:70,h:44,name:'Acenda o LED',color:'#2363b5',width:2.2});
  line([[10,14],[16,14],[20,10],[26.92,10]]);
  line([[37.08,10],[51,10],[58,17],[58,20.73]]);
  line([[58,23.27],[58,28],[52,34],[20,34],[16,30],[10,30]]);
  pad(10,14,6,1.5);pad(10,30,6,1.5);
  ops.push({type:'pair',x:32,y:10,pitch:10.16,angle:0,d:4.4,drill:1.15});
  ops.push({type:'pair',x:58,y:22,pitch:2.54,angle:90,d:1.98,drill:1.05});
 }else if(id==='heart'){
  Object.assign(s,{name:'Coração',w:84,h:72,color:'#9b3970'});
  for(const sign of [-1,1]){
    for(let k=0;k<4;k++){
      const inset=k*4.25,pts=[[2.5,16+inset],[10,8.5+inset],[23-inset*.4,8.5+inset],[33-inset,18.5+inset*.4],[33-inset,31],[3,61-inset]];
      if(k===3)pts.splice(2,2,[33-inset,21.25]);
      const ps=pts.map(([a,b])=>[42+a*sign,b]);
      line(ps,1.55);pad(...ps[0],3.4,1);pad(...ps.at(-1),3.4,1);
    }
  }
  line([[30,31],[38,31],[41,25],[45,37],[48,31],[54,31]],1.45);pad(30,31,3.4,1);pad(54,31,3.4,1);
 }else return blank();
 return s;
}
root.Examples={blank,examples};
})(globalThis);
