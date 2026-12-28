/* CircuITO. Mesma referência XY da tampa. Cada nível descreve uma seção
   sólida. As paredes, os quatro pilares e o fundo formam uma peça única. */
(function(root){
'use strict';
const {rect,disk,uni,sub,inter,mesh,stl}=root.Geo;
const faces={front:'Frente',back:'Traseira',left:'Esquerda',right:'Direita'};
const ranges={depth:[12,100],wall:[1.6,4],gap:[.1,1],pilot:[2,4],slots:[1,24],
  slotWidth:[1.2,5],portW:[3,230],portH:[3,96],shift:[-118,118],bottom:[1,96]};
const mm=n=>Math.round(n*1000)/1000;
const txt=n=>mm(n).toLocaleString('pt-BR');
const pt=(x,y)=>({X:Math.round(1000*x),Y:Math.round(1000*y)});
const box=(x,y,w,h)=>[pt(x,y),pt(x+w,y),pt(x+w,y+h),pt(x,y+h)];
const translate=(ps,x,y)=>ps.map(l=>l.map(p=>({X:p.X+Math.round(x*1000),Y:p.Y+Math.round(y*1000)})));
const horizontal=f=>f==='front'||f==='back';
function dimensions(s,b){
  const m=mm(root.Geo.mountMargin(s.radius)),boss=3.5;
  const inset=mm(b.wall+b.gap),center=mm(inset+m);
  const W=mm(s.w+2*inset),H=mm(s.h+2*inset);
  const reserve=mm(center+boss+.75);
  const along=side=>horizontal(side)?W:H;
  const span=side=>mm(along(side)-reserve*2);
  return {m,boss,inset,center,W,H,reserve,along,span};
}
function defaults(s){
  const b={enabled:true,depth:28,wall:2,gap:.3,pilot:2.5,slots:9,slotWidth:2.4,
    port:true,side:'front',portW:18,portH:10,shift:0,bottom:5,color:'#324b54'};
  const d=dimensions(s,b);
  if(d.span(b.side)<6&&d.span('right')>d.span(b.side))b.side='right';
  if(d.span(b.side)<3)b.port=false;
  else b.portW=Math.min(b.portW,Math.floor(d.span(b.side)));
  return b;
}
function check(b){
  if(!b||typeof b!=='object'||typeof b.side!=='string'||!Object.hasOwn(faces,b.side)||
    !Number.isInteger(b.slots)||typeof b.enabled!=='boolean'||typeof b.port!=='boolean'||
    typeof b.color!=='string'||!/^#[a-f0-9]{6}$/i.test(b.color))throw Error('Configuração da caixa inválida.');
  for(const [k,[min,max]] of Object.entries(ranges)){
    if(!Number.isFinite(b[k])||b[k]<min||b[k]>max)throw Error('Confira os limites das medidas da caixa.');
  }
}
function build(s,g){
  const b=s.box;check(b);
  if(!s.mount||g.drills.length<4)throw Error('Ative os quatro furos de fixação na placa.');
  const {m,boss,inset,center,W,H,along,span}=dimensions(s,b);
  const warnings=[],issues=[],cuts=[],vents=[];
  const floor=mm(b.wall), seat=mm(floor+b.depth), lip=mm(Math.min(1.2,g.base-.2));
  const Z=mm(seat+lip),lidZ=mm(seat-(g.raised&&g.active[1]?g.dz:0));
  const boreDepth=Math.min(12,b.depth-1.5), bottomOfHole=mm(seat-boreDepth);
  const outer=uni([rect(W,H,Math.min(s.radius,m+boss)+inset)]);
  const recess=uni([rect(W,H,s.radius+inset,b.wall)]);
  // O apoio avança 1 mm sob a placa. Os cantos têm abas maciças,
  // com raio de 3,5 mm ao redor de cada guia, ligadas às duas paredes.
  const margin=inset+1;
  const axes=g.drills.slice(0,4).map(([x,y])=>[mm(x+inset),mm(y+inset)]);
  const blocks=[],pilots=[];
  for(const [x,y] of axes){
    const sx=x<W/2?1:-1,sy=y<H/2?1:-1;
    const corner=[pt(margin,margin),pt(center+boss,margin)];
    for(let i=0;i<=12;i++)corner.push(pt(center+boss*Math.cos(i*Math.PI/24),center+boss*Math.sin(i*Math.PI/24)));
    corner.push(pt(margin,center+boss));
    if(sx*sy<0)corner.reverse();
    blocks.push(corner.map(p=>pt(sx>0?p.X/1000:W-p.X/1000,sy>0?p.Y/1000:H-p.Y/1000)));
    pilots.push(disk(x,y,b.pilot/2));
  }
  const cavity=sub([box(margin,margin,W-2*margin,H-2*margin)],blocks);
  const support=sub(outer,cavity);
  const seatBand=sub(support,pilots);
  const rim=sub(outer,recess);
  const bearing=translate(support,-inset,-inset);
  if(inter(bearing,g.holes.slice(4)).length)
    issues.push('Um furo de componente coincide com um apoio. Mova o furo para dentro da placa.');
  if(inter(bearing,g.areas[1]).length){
    if(g.raised)issues.push('Há relevo no verso sobre um apoio. Afaste a trilha ou use o modo Canal.');
    else warnings.push('Confira o contato entre a fita do verso e os apoios da tampa.');
  }
  const heads=g.drills.slice(0,4).map(([x,y])=>disk(x,y,3.2));
  if(inter(heads,g.areas[0]).length)warnings.push('Há cobre próximo a um parafuso. Confira a cabeça real e o isolamento da trilha.');
  function cut(face,u,width,z0,z1,kind){
    // Deslocamento positivo para a direita de quem olha a face por fora.
    const len=along(face), flip=face==='back'||face==='right';
    const middle=mm(len/2+(flip?-u:u));
    const start=mm(middle-width/2),deep=margin+1.5;
    const shape=face==='front'?box(start,H-deep,width,deep+1)
      :face==='back'?box(start,-1,width,deep+1)
      :face==='left'?box(-1,start,deep+1,width):box(W-deep,start,deep+1,width);
    const rec={face,middle,width,shape,z0:mm(z0),z1:mm(z1),kind};
    cuts.push(rec);return rec;
  }
  const portLimit=span(b.side);
  let port=null;
  if(b.port){
    if(b.portW+2*Math.abs(b.shift)>portLimit+.0001)
      issues.push('A abertura atingiria um pilar. A largura central disponível é de '+txt(portLimit)+' mm. Reduza a largura ou o deslocamento.');
    else if(b.bottom+b.portH>b.depth-1)
      issues.push('O borne atingiria o assento da tampa. Deixe ao menos 1 mm livre acima da abertura.');
    else port=cut(b.side,b.shift,b.portW,floor+b.bottom,floor+b.bottom+b.portH,'port');
  }
  const vf=horizontal(b.side)?['left','right']:['front','back'];
  const available=span(vf[0]),rib=1.8,slotWidth=mm(Math.min(b.slotWidth,available));
  const n=Math.min(b.slots,Math.floor((available+rib+.00001)/(slotWidth+rib)));
  if(n<1)throw Error('Aumente a placa para comportar os respiros.');
  if(n<b.slots||slotWidth<b.slotWidth)warnings.push('Respiros ajustados ao espaço livre nos cantos.');
  const pitch=n>1?Math.min(slotWidth+3.1,(available-slotWidth)/(n-1)):0;
  const length=mm((b.depth-4)*.72);
  for(let i=0;i<n;i++){
    const u=(i-(n-1)/2)*pitch;
    vents.push(cut(vf[0],u,slotWidth,floor+2,floor+2+length,'vent'));
    vents.push(cut(vf[1],u,slotWidth,seat-2-length,seat-2,'vent'));
  }
  const levels=[...new Set([0,floor,bottomOfHole,seat,Z,...cuts.flatMap(c=>[c.z0,c.z1])])].sort((a,b)=>a-b);
  const slices=[];
  for(let i=1;i<levels.length;i++){
    const z0=levels[i-1],z1=levels[i],mid=(z0+z1)/2;
    let p=mid<floor?outer:mid>=seat?rim:mid>=bottomOfHole?seatBand:support;
    const holes=cuts.filter(c=>mid>c.z0&&mid<c.z1).map(c=>c.shape);
    p=sub(p,holes);
    slices.push({p,z0,z1,kind:'case'});
  }
  return {W,H,Z,m,seat,lip,lidZ,inset,cavity,axes,pilots,outer,boss,boreDepth,port,portLimit,slots:n,
    slotWidth,length,vents,ventSides:vf,slices,warnings,issues,fullHeight:mm(lidZ+g.thickness),b};
}
function triangles(c){
  if(!c.triangles)c.triangles=mesh(c.slices,c.H);
  return c.triangles;
}
function output(c){
  if(c.issues.length)throw Error(c.issues[0]);
  return stl(triangles(c));
}
function notes(c){
  const b=c.b;
  return [
    'CircuITO | Caixa aberta com a própria placa como tampa',
    'Corpo externo '+[c.W,c.H,c.Z].map(txt).join(' × ')+' mm. Altura montada '+txt(c.fullHeight)+' mm, sem parafusos ou componentes.',
    'Altura interna '+txt(b.depth)+' mm até a face de apoio. Borda superior e fundo de '+txt(b.wall)+' mm. Folga de '+txt(b.gap)+' mm por lado.',
    'Furos de passagem da tampa Ø 3,2 mm. Quatro guias cegas Ø '+txt(b.pilot)+' mm e profundidade '+txt(c.boreDepth)+' mm. Sem rosca impressa.',
    'Distâncias entre centros '+txt(c.W-2*c.axes[0][0])+' × '+txt(c.H-2*c.axes[0][1])+' mm.',
    c.slots+' respiros por lado, '+txt(c.slotWidth)+' × '+txt(c.length)+' mm cada. '+(c.ventSides[0]==='left'?'Fileira baixa à esquerda e alta à direita.':'Fileira baixa na frente e alta na traseira.'),
    c.port?'Janela para borne na face '+faces[b.side].toLowerCase()+', '+txt(b.portW)+' × '+txt(b.portH)+' mm. Borda inferior '+txt(b.bottom)+' mm acima do piso interno. Deslocamento de '+txt(b.shift)+' mm em relação ao centro, positivo para a direita olhando a face pelo lado de fora.':'Sem abertura para borne.',
    'A frente corresponde à borda inferior do desenho 2D da placa vista de frente.',
    'Imprima caixa.stl com o fundo na mesa e a boca para cima. Imprima a placa separadamente, sem redimensionar. Veja no fatiador se a ponte sobre a janela precisa de suporte.',
    'Ajuste o furo-guia ao parafuso para plástico ou ao macho de rosca que for usar. Faça uma amostra. Confira a profundidade, a altura dos componentes e o isolamento do cobre antes de fechar.',
    'Mantenha as fendas livres. Verifique a temperatura em uso. Este modelo didático não tem classificação térmica, de vedação ou de proteção elétrica. Use somente em baixa tensão com pilhas.',
    ...c.warnings].join('\r\n');
}
root.Caixa={defaults,build,check,triangles,output,notes,faces,ranges,dimensions};
})(globalThis);
