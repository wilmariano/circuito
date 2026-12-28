'use strict';
const $=id=>document.getElementById(id);
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icons[name]+'</svg>';
document.querySelectorAll('[data-i]').forEach(el=>{const b=el.parentNode;if(!b.textContent.trim()&&b.title)b.setAttribute('aria-label',b.title);el.outerHTML=icon(el.dataset.i);});
let state=Examples.examples('butterfly'),geometry,historyBack=[],historyNext=[],tool='line',snap=true;
const view=new View($('viewer')), dialog=$('modal'),canvas=$('viewer'), cache=new Map();
const format=n=>Number(n.toFixed(2)).toLocaleString('pt-BR');
const plateDims=g=>[g.w,g.h,g.thickness].map(format).join(' × ')+' mm';
const side=()=>state.sides[view.side];
const active=(node,flag)=>{node.classList.toggle('active',flag);node.setAttribute('aria-pressed',String(flag));};
const controls=['w','h','base','width','dz','radius'];
let notice;
function message(text,time=4500){
  clearTimeout(notice);$('status').textContent=text;$('status').hidden=false;
  notice=setTimeout(()=>$('status').hidden=true,time);
}
function modal(title,html){
  $('modalTitle').textContent=title;$('content').innerHTML=html;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function close(){dialog.close();}
$('close').onclick=close;
dialog.addEventListener('click',e=>{if(e.target===dialog&&(!document.elementsFromPoint(e.clientX,e.clientY).some(el=>el.parentElement===dialog))){
  const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
}});
function choice(id,symbol,title,desc){
  return '<button class="choice" id="'+id+'">'+icon(symbol)+'<span>'+title+'<small>'+desc+'</small></span></button>';
}
function ask(title,text,action){
  modal(title,'<p>'+text+'</p><button id="yes" class="primary">Continuar</button>');
  $('yes').onclick=()=>{close();action();};
}
function colors(){
  const div=$('palette');div.replaceChildren();
  let match=false;
  for(const [color,name] of [['#108577','Verde-petróleo'],['#2363b5','Azul'],['#7b50b5','Violeta'],['#dc5b4c','Coral'],['#eba72c','Amarelo'],['#273338','Grafite']]){
    const b=document.createElement('button');b.title=name;b.style.background=color;b.setAttribute('aria-label',name);
    if(state.color===color){b.className='selected';b.innerHTML=icon('check');match=true;}
    b.onclick=()=>{state.color=color;colors();view.draw();};div.append(b);
  }
  const holder=document.createElement('label');holder.id='custom';holder.title='Outra cor';
  if(!match){holder.className='selected';holder.style.background=state.color;}
  const custom=document.createElement('input');custom.type='color';custom.value=state.color;custom.setAttribute('aria-label','Outra cor');
  custom.oninput=()=>{state.color=custom.value;view.draw();};custom.onchange=colors;
  holder.append(custom);div.append(holder);
}
function fit(){
  if(inCase){setCaseMode(caseMode);return;}
  view.reset();draw();
}
function draw(){
  $('percent').textContent=Math.round(view.zoom*100)+'%';
  if(inCase){drawCase();return;}
  view.showPhoto=$('showPhoto').checked;view.grid=$('grid').checked;view.ghost=$('ghost').checked;
  view.reference=side().image?cache.get(side().image.src):null;
  if(view.reference)view.reference.box=photoBox(side().image,view.reference.img);
  view.draw(geometry,state);
}
function render(){
  geometry=Geo.make(state);
  for(const key of controls)$(key).value=Number(state[key].toFixed(3));
  $('mount').checked=state.mount; $('detail').value=state.detail||'#e78a47';
  $('title').textContent=state.name;
  $('dims').textContent=plateDims(geometry);
  $('face').querySelector('span').textContent=view.side?'Verso':'Frente';
  $('face').title=view.side?'Exibindo o verso. Ver frente':'Exibindo a frente. Ver verso';
  $('face').setAttribute('aria-label',$('face').title);
  active($('face'),!!view.side);$('face').style.color=view.side?'var(--teal)':'';
  for(const m of ['raised','channel'])active($(m),state.mode===m);
  $('zTitle').textContent=geometry.raised?'Altura':'Profundidade';
  const img=side().image;
  $('photo').hidden=!img;$('drop').hidden=!!img;
  $('widthTitle').textContent=img?.auto?'Largura manual':'Largura';
  if(img){
    $('filename').textContent=img.name;
    for(const k of ['threshold','grow','clean'])$(k).value=img[k];$('invert').checked=img.invert;
    $('level').textContent=img.threshold;$('autooptions').hidden=!img.auto;
    active($('auto'),img.auto);active($('ref'),!img.auto);
  }
  $('undo').disabled=!historyBack.length;$('redo').disabled=!historyNext.length;
  if(view.edit&&tool==='line')setTool(tool);
  colors();refreshCase();draw();
}
function edit(flag){
  view.edit=flag;$('stage').classList.toggle('editing',flag);
  $('tools').hidden=!flag;$('sim').hidden=flag;$('opts').hidden=!flag;
  active($('edit2d'),flag);active($('model3d'),!flag);
  $('hint').querySelector('span').textContent=flag?'Shift + arraste para mover':'Arraste para girar';
  canvas.setAttribute('aria-label',flag?'Editor de trilhas e furos':'Modelo tridimensional interativo da placa');
  view.preview=null;gesture=null;setTool(tool);fit();
}
function saveUndo(old){
  historyBack.push(old);if(historyBack.length>22)historyBack.shift();historyNext=[];
}
function change(fn,remember=true){
  const old=state;state=structuredClone(state);
  try{
    fn();Geo.make(state);
    if(remember)saveUndo(old);
    render();
    return true;
  }catch(e){state=old;render();message(e.message);return false;}
}
function undo(redo=false){
  const from=redo?historyNext:historyBack,to=redo?historyBack:historyNext;
  if(!from.length)return;to.push(state);state=from.pop();
  if(inCase&&(!state.box||!state.mount))leaveCase();else render();
}
function replace(next){
  const old=state;state=next;
  try{Geo.make(next);}catch(e){state=old;throw e;}
  historyBack=[];historyNext=[];view.side=0;
  if(inCase)leaveCase();else{edit(false);render();}
  for(const k of cache.keys())if(!state.sides.some(s=>s.image?.src===k))cache.delete(k);
}
function number(el){
  let n=el.valueAsNumber;
  if(!Number.isFinite(n)||n<+el.min||n>+el.max)throw Error('Use um valor de '+format(+el.min)+' a '+format(+el.max)+'.');return n;
}
for(const k of controls)$(k).onchange=()=>{
  const ok=change(()=>{
    const val=number($(k)),prev=state[k];state[k]=val;
    if(k==='w'||k==='h'){
      const a=k==='w'?val/prev:1,b=k==='h'?val/prev:1;
      state.radius=Math.min(state.radius,state.w/2-.1,state.h/2-.1);
      for(const s of state.sides){
        for(const op of s.ops){
          if(op.pts)op.pts=op.pts.map(([x,y])=>[x*a,y*b]);
          else{op.x*=a;op.y*=b;}
        }
        if(s.image)vectorize(s);
      }
    }
  });
  if(ok&&['w','h'].includes(k))message('Posições ajustadas. Confira as ilhas e o passo dos componentes.');
};
$('detail').onchange=()=>state.detail=$('detail').value;
$('mount').onchange=()=>change(()=>{
  state.mount=$('mount').checked;
  if(!state.mount&&state.box){state.box.enabled=false;message('Caixa retirada do kit. Abra Caixa para reativar os furos de fixação.');}
});
for(const mode of ['raised','channel'])$(mode).onclick=()=>change(()=>state.mode=mode);
for(const k of ['showPhoto','grid','ghost'])$(k).onchange=draw;
$('copper').onchange=()=>{view.copper=$('copper').checked;draw();};
$('face').onclick=()=>{view.side=1-view.side;render();message(view.side?'Verso · vista espelhada em relação à frente':'Frente da placa',2200);};
$('edit2d').onclick=()=>edit(true);$('model3d').onclick=()=>edit(false);
$('fit').onclick=fit;
function zoom(r){const old=view.zoom;view.zoom=Math.max(.35,Math.min(9,old*r));view.dx*=view.zoom/old;view.dy*=view.zoom/old;draw();}
$('percent').onclick=()=>{view.dx=view.dy=0;zoom(1/view.zoom);};
$('out').onclick=()=>zoom(1/1.2);$('in').onclick=()=>zoom(1.2);
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0014));};
function focusView(){
  let expanded=document.body.classList.toggle('focus');
  $('fullscreen').innerHTML=icon(expanded?'minimize':'maximize');
  $('fullscreen').title=expanded?'Restaurar painéis':'Expandir área de trabalho';
  $('fullscreen').setAttribute('aria-label',$('fullscreen').title);draw();
}
$('fullscreen').onclick=focusView;
$('editor').onclick=()=>{if(inCase)leaveCase();else if(view.edit)edit(false);else fit();};
$('name').onclick=()=>{
  modal('Nome do projeto','<input maxlength="48" aria-label="Nome do projeto" id="rename"><button class="primary" id="ok">Salvar nome</button>');
  $('rename').value=state.name;$('rename').select();
  $('ok').onclick=()=>{state.name=$('rename').value.trim()||'Minha placa';close();render();};
  $('rename').onkeydown=e=>{if(e.key==='Enter')$('ok').click();};
};
$('examples').onclick=()=>{
  modal('Escolha um projeto','<p>Abra um exemplo para editar ou comece com uma placa em branco. Salve o projeto atual antes de trocá-lo.</p><div class="gallery"></div>');
  for(const id of ['butterfly','led','heart','blank']){
    const s=Examples.examples(id),b=document.createElement('button');
    b.innerHTML='<canvas></canvas>'+(id==='blank'?'Placa em branco':s.name);
    $('content').querySelector('.gallery').append(b);
    let mini=new View(b.firstChild);
    mini.zoom=1;mini.tilt=.22;mini.angle=-.1;
    b.onclick=()=>{close();replace(s);if(id==='led')message('Consulte o Guia da oficina para montar o LED.',3600);};
    requestAnimationFrame(()=>mini.draw(Geo.make(s),s));
  }
};
$('guide').onclick=()=>modal('Guia da oficina',`
<p><strong>Do desenho à fita de cobre</strong></p>
<ol><li>Use uma foto de frente, recortada, com fundo claro. Se já desenhou as trilhas, selecione <b>Extrair traços</b>. O limiar separa o desenho do fundo. Expandir altera o contorno, em milímetros por lado.</li>
<li>Se houver símbolos elétricos, escolha <b>Só referência</b>. No editor 2D, arraste para ligar dois pontos. Use <b>Componente</b> para abrir uma interrupção e dois furos. Confira o passo na peça real. A borracha recorta trilhas, e o botão Desfazer também remove os últimos furos.</li>
<li>Alterne <b>Frente</b> e <b>Verso</b> para trabalhar na outra face. A vista já é espelhada. Os furos atravessam toda a base. Para ligar as faces, use um terminal ou fio que faça contato com o cobre dos dois lados.</li>
<li>Para fita recortada, imprima em <b>Relevo</b> e aplique-a sobre os ressaltos. Para assentar a fita nas cavidades, escolha <b>Canal</b> e use o prensador do kit. Comece com um teste pequeno para verificar folgas e aderência.</li>
<li>O STL contém a geometria em milímetros. Para duas cores, abra o <b>3MF</b> e confira a atribuição dos filamentos. Defina a cor secundária em Mais ajustes. Em outro fatiador, importe os arquivos de <b>partes</b> do kit juntos como um único objeto com várias peças e atribua os filamentos. A cor de cobre na tela simula a fita.</li></ol>
<p class="note"><strong>Monte uma caixa</strong><br>Abra Caixa para ativar os quatro furos da tampa. Ajuste a altura útil, a folga por lado e as medidas reais do borne. A frente corresponde à borda inferior do editor 2D. A vista Explodida mostra o alinhamento dos pilares. Confira o espaço sob a tampa e deixe os respiros livres. A ventilação é passiva e exige um teste de temperatura. No kit, imprima placa e caixa como peças separadas. Os furos-guia são cegos e sem rosca. Teste a medida com seu parafuso antes da montagem.</p>
<p class="note"><strong>Oficina de LED</strong><br>Abra “Acenda o LED” em Exemplos. Com a frente voltada para você e o resistor em cima, use o terminal superior esquerdo para o positivo de duas pilhas AA em série e o inferior para o negativo. Monte um resistor de 330 Ω no par superior e um LED vermelho no par direito, com o ânodo para cima. Confira a polaridade e a continuidade antes de ligar.</p>
<p class="note warn">Trabalhe com pilhas e baixa corrente, sob supervisão. Nunca ligue a placa à rede elétrica. Recorte e isole o cobre com a alimentação removida. A fita e o plástico podem ser danificados pelo calor. Teste possíveis curtos com um multímetro. Os desenhos artísticos são exercícios de fabricação.</p>
<p>Referências de oficina · <a href="https://www.youtube.com/shorts/n1hmLTH086A" target="_blank" rel="noopener noreferrer">The Raccoon Lab</a> e <a href="https://www.youtube.com/watch?v=PLliKgzKKUI" target="_blank" rel="noopener noreferrer">QZW Labs</a>.</p>`);
let gesture=null;
const spec={drill:1.15,d:4,erase:4,pitch:10.16,angle:0};
function setTool(t){
  tool=t;document.querySelectorAll('[data-tool]').forEach(b=>active(b,b.dataset.tool===t));
  active($('snap'),snap);
  canvas.style.cursor=!view.edit?'grab':tool==='move'?'move':'crosshair';
  const num=(key,label,min,max,step)=>'<label>'+label+'<input type="number" id="val'+key+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+spec[key]+'"></label>';
  const hole=num('drill','Furo Ø',.6,8,.05);
  const opts={
    line:'Arraste para traçar · '+format(state.width)+' mm',move:'Arraste para mover a placa',
    pad:hole+num('d','Ilha Ø',1,15,.1),hole,
    cut:num('erase','Borracha Ø',.6,30,.2)+' Arraste para recortar',
    pair:'<label>Peça<select id="part"><option value="10.16">Resistor</option><option value="2.54">LED</option><option value="0">Outra</option></select></label>'+num('pitch','Passo',2,40,.01)+hole+'<button title="Girar 90°" id="rot">'+icon('rotate-cw')+spec.angle+'°</button>'
  };
  $('opts').innerHTML=opts[t];
  for(const k of Object.keys(spec)){
    const inp=$('val'+k);if(inp)inp.onchange=()=>{try{spec[k]=number(inp);}catch(e){message(e.message);inp.value=spec[k];}};
  }
  if(t==='pair'){
    $('part').value=[10.16,2.54].includes(spec.pitch)?String(spec.pitch):'0';
    $('part').onchange=()=>{if(+$('part').value){spec.pitch=+$('part').value;spec.drill=spec.pitch===2.54?1.05:1.15;setTool(t);}else $('valpitch').focus();};
    $('rot').onclick=()=>{spec.angle=spec.angle?0:90;setTool(t);};
  }
}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
$('snap').onclick=()=>{snap=!snap;setTool(tool);message(snap?'Encaixe de 0,5 mm ativado':'Posicionamento livre',2000);};
$('undo').onclick=()=>undo();$('redo').onclick=()=>undo(true);
$('clear').onclick=()=>ask('Limpar esta face?','Todos os traços, furos manuais e a foto desta face serão removidos.',()=>change(()=>state.sides[view.side]={ops:[]}));
function loc(e){
  const r=canvas.getBoundingClientRect();
  return view.unmap(e.clientX-r.left,e.clientY-r.top).map(n=>snap?Math.round(n*2)/2:Math.round(n*100)/100);
}
canvas.onpointerdown=e=>{
  if(gesture||e.button===2)return;
  canvas.setPointerCapture(e.pointerId);
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,a:view.angle,t:view.tilt,dx:view.dx,dy:view.dy,
    start:inCase?null:loc(e),kind:e.shiftKey||e.button===1?'move':view.edit?tool:'rotate'};
};
canvas.onpointermove=e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  const a=gesture,dx=e.clientX-a.x,dy=e.clientY-a.y;
  if(a.kind==='rotate'){
    view.angle=a.a+dx/165;view.tilt=Math.max(.01,Math.min(1.42,a.t+dy/200));
  }else if(a.kind==='move'){view.dx=a.dx+dx;view.dy=a.dy+dy;}
  else if(['line','cut'].includes(a.kind)){
    const end=loc(e);
    const pts=end[0]===a.start[0]&&end[1]===a.start[1]?[end]:[a.start,end];
    view.preview={paths:Geo.stroke(pts,a.kind==='cut'?spec.erase:state.width),cut:a.kind==='cut'};
  }
  draw();
};
canvas.onpointercancel=()=>{gesture=null;view.preview=null;draw();};
canvas.onpointerup=e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  const {kind:type,start}=gesture;gesture=null;view.preview=null;
  if(type==='rotate'||type==='move'){if(inCase)draw();return;}
  const [x,y]=loc(e);
  change(()=>{
    if(x<0||x>state.w||y<0||y>state.h)throw Error('Escolha um ponto dentro da placa.');
    const op={type,x,y};
    if(type==='line'||type==='cut'){
      op.pts=Math.hypot(x-start[0],y-start[1])<.1?[[x,y]]:[start,[x,y]];
      if(type==='cut')op.width=spec.erase;
    }else{
      op.drill=spec.drill;op.d=spec.d;
      if(type==='pair'){
        op.pitch=spec.pitch;op.angle=spec.angle;op.d=Math.min(spec.pitch-.56,4.4);
      }
      if(type!=='hole'&&op.d<op.drill+.7)throw Error('A ilha precisa ser pelo menos 0,7 mm maior que o furo. Confira o passo.');
    }
    if(side().ops.length>=600)throw Error('Limite de 600 operações nesta face.');
    side().ops.push(op);
  });
};
document.addEventListener('keydown',e=>{
  if(dialog.open||/INPUT|SELECT/.test(e.target.tagName))return;
  if(e.key==='Escape'&&document.body.classList.contains('focus'))focusView();
  if((e.ctrlKey||e.metaKey)&&['z','y'].includes(e.key.toLowerCase())){
    e.preventDefault();undo(e.shiftKey||e.key.toLowerCase()==='y');
  }
});
wireCase();
new ResizeObserver(draw).observe(canvas);
edit(false);render();


// Imagens tratadas no navegador. O projeto guarda uma cópia reduzida, sem EXIF.
function photoBox(meta,img,project=state){
  const scale=Math.min((project.w-12)/img.width,(project.h-12)/img.height);
  const w=img.width*scale,h=img.height*scale;
  return {x:(project.w-w)/2,y:(project.h-h)/2,w,h};
}
function vectorize(s,project=state){
  const p=s.image;
  if(!p?.auto){delete s.paths;return;}
  const {img,gray}=cache.get(p.src);
  const mask=gray.map(v=>Number(p.invert?v>p.threshold:v<p.threshold));
  const loops=Geo.trace(mask,img.width,img.height,photoBox(p,img,project),p.clean);
  s.paths=s===project.sides[1]?loops.map(l=>l.map(([x,y])=>[project.w-x,y]).reverse()):loops;
}
function loadImg(src){
  return new Promise((resolve,reject)=>{
    const img=new Image();img.onload=()=>resolve(img);
    img.onerror=()=>reject(Error('Não consegui ler a imagem. Escolha um PNG, JPG ou WEBP válido.'));
    img.src=src;
  });
}
async function cacheImg(src){
  if(cache.has(src))return;
  if(!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(src)||src.length>3700000)throw Error('Imagem de projeto inválida.');
  const img=await loadImg(src);
  if(Math.max(img.width,img.height)>850)throw Error('A imagem deste projeto excede 850 px.');
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
  const data=ctx.getImageData(0,0,c.width,c.height).data,gray=new Uint8Array(data.length/4);
  for(let i=0;i<gray.length;i++)gray[i]=Math.round(data[4*i]*.299+data[4*i+1]*.587+data[4*i+2]*.114);
  cache.set(src,{img,gray});
}
async function importPhoto(file){
  if(!file)return;
  try{
    if(!['image/jpeg','image/webp','image/png'].includes(file.type)||file.size>12*1024*1024)
      throw Error('Escolha um arquivo PNG, JPG ou WEBP de até 12 MB.');
    const url=URL.createObjectURL(file);let img;
    try{img=await loadImg(url);}finally{URL.revokeObjectURL(url);}
    if(img.naturalHeight*img.naturalWidth>50000000||Math.min(img.width,img.height)<8)throw Error('Recorte a foto. Use entre 8 pixels por lado e 50 megapixels no total.');
    const c=document.createElement('canvas'),scale=Math.min(1,820/Math.max(img.width,img.height));
    c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
    const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
    const src=c.toDataURL('image/png');
    const p={src,name:file.name.slice(0,80),auto:true,threshold:145,grow:0,clean:12,invert:false};
    modal('Como usar a imagem?',`<img id="mini" alt="Imagem selecionada" style="max-height:150px;max-width:100%;margin:auto">
      `+choice('tracing','route','Extrair trilhas automaticamente','Para arte ou desenho de trilhas pronto. Tudo que for escuro entra no modelo, inclusive letras e símbolos.')+
      choice('manual','pen-tool','Usar como referência','Para esquemas elétricos. Desenhe as ligações sobre a foto e marque os furos dos componentes.')+
      '<p class="note">A imagem substituirá o desenho da face atual. A outra face será preservada. Você pode desfazer esta ação.</p>');
    $('mini').src=src;
    const apply=async(auto)=>{
      close();await cacheImg(src);p.auto=auto;
      const ok=change(()=>{
        const next={ops:[],image:p};state.sides[view.side]=next;
        if(view.side===0)state.name=file.name.replace(/\.[^.]*$/,'').slice(0,48)||'Minha placa';
        try{vectorize(next);}catch(e){p.auto=false;message(e.message+' Usei a foto como referência.',6000);}
      });
      if(ok){
        if(inCase)leaveCase();
        tool='line';
        $('showPhoto').checked=true;edit(true);$('settings').scrollTop=0;
        if(auto&&p.auto)message(side().paths.length?'Confira os traços laranja antes de imprimir.':'Nenhum traço detectado. Ajuste o limiar.',4000);
        if(!auto)message('Arraste para desenhar e clique para colocar ilhas ou componentes.');
      }
    };
    $('tracing').onclick=()=>apply(true).catch(e=>message(e.message));
    $('manual').onclick=()=>apply(false).catch(e=>message(e.message));
  }catch(e){message(e.message);}
}
$('drop').onclick=$('changePhoto').onclick=()=>$('file').click();
$('file').onchange=e=>{importPhoto(e.target.files[0]);e.target.value='';};
document.addEventListener('dragover',e=>{e.preventDefault();$('drop').classList.add('over');});
document.addEventListener('dragleave',()=>$('drop').classList.remove('over'));
document.addEventListener('drop',e=>{e.preventDefault();$('drop').classList.remove('over');if(!dialog.open)importPhoto(e.dataTransfer.files[0]);});
$('threshold').oninput=()=>$('level').textContent=$('threshold').value;
for(const k of ['threshold','clean','grow','invert'])$(k).onchange=()=>change(()=>{
  side().image[k]=k==='invert'?$(k).checked:number($(k));vectorize(side());
});
for(const id of ['auto','ref'])$(id).onclick=()=>change(()=>{side().image.auto=id==='auto';vectorize(side());});
$('remove').onclick=()=>change(()=>{delete side().image;delete side().paths;});
const stem=()=>('CircuITO_'+state.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9_-]+/g,'_')).slice(0,64);
function download(name,bytes,mime){
  const u=URL.createObjectURL(new Blob([bytes],{type:mime})),a=document.createElement('a');
  a.href=u;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),45000);
}
function projectText(){return JSON.stringify(state,(k,v)=>k==='paths'?undefined:v);}
async function openProject(file){
  if(!file)return;
  try{
    const check=q=>{if(!q)throw Error('Projeto inválido ou incompatível.');};
    check(file.size<9000000);
    const obj=JSON.parse(await file.text());
    const range=(v,min,max)=>check(Number.isFinite(v)&&v>=min&&v<=max);
    check(obj.version===1&&typeof obj.name==='string'&&obj.name.length<=48&&/^#[a-f0-9]{6}$/i.test(obj.color)&&['raised','channel'].includes(obj.mode));
    if(obj.box!==undefined){Caixa.check(obj.box);check(!obj.box.enabled||obj.mount);}
    if(obj.detail!==undefined)check(typeof obj.detail==='string'&&/^#[a-f0-9]{6}$/i.test(obj.detail));
    for(const k of controls)range(obj[k],+$(k).min,+$(k).max);
    check(Array.isArray(obj.sides)&&obj.sides.length===2&&typeof obj.mount==='boolean');
    for(const s of obj.sides){
      check(Array.isArray(s.ops)&&s.ops.length<=600);
      delete s.paths;
      if(s.image){
        const p=s.image;
        check(typeof p.name==='string'&&typeof p.src==='string'&&typeof p.auto==='boolean'&&typeof p.invert==='boolean');
        range(p.grow,-1,2);range(p.clean,1,500);range(p.threshold,10,245);
        await cacheImg(p.src);vectorize(s,obj);
      }
      let total=0;
      for(const op of s.ops){
        check(['line','cut','pad','hole','pair','dot'].includes(op.type));
        if(op.type==='line'||op.type==='cut'){
          check(Array.isArray(op.pts)&&op.pts.length>0);total+=op.pts.length;check(total<4000);
          if(op.width!==undefined)range(op.width,0,30);
          for(const item of op.pts){check(Array.isArray(item)&&item.length===2);item.forEach(n=>range(n,-2000,2000));}
        }else{
          range(op.x,0,240);range(op.y,0,240);
          if(op.type!=='hole')range(op.d,.6,15);
          if(op.type!=='dot')range(op.drill,.6,8);
          if(op.type==='pair'){range(op.pitch,2,40);range(op.angle,0,360);}
        }
      }
    }
    replace(obj);if(obj.box?.enabled)showCase();message('Projeto aberto.');
  }catch(e){message('Não foi possível abrir este projeto. '+e.message);}
}
$('project').onclick=()=>{
  modal('Projeto',choice('save','save','Salvar projeto','Baixe o JSON com as duas faces e as imagens reduzidas para continuar depois.')+
    choice('load','folder-open','Abrir projeto','Substitua a placa atual por um arquivo JSON do CircuITO.')+
    choice('new','plus','Nova placa','Comece com a área de trabalho vazia.'));
  $('save').onclick=()=>{download(stem()+'.json',projectText(),'application/json');close();};
  $('load').onclick=()=>{close();$('json').click();};
  $('new').onclick=()=>ask('Começar de novo?','As alterações que você ainda não salvou serão perdidas.',()=>{replace(Examples.blank());edit(true);});
};
$('json').onchange=e=>{openProject(e.target.files[0]);e.target.value='';};


// Exportação local. Na edição Flask, o servidor recebe só os triângulos da peça.
async function exportBoard(g,signal,report){
  const tris=Geo.mesh(g.slices,g.h);
  if(!document.body.dataset.flask)return Geo.stl(tris);
  return CircuITOFila.exportSTL(tris,signal,report);
}
function svg(g,j){
  const paths=a=>a.map(loop=>'M'+loop.map(p=>[(j?g.w-p.X/1000:p.X/1000).toFixed(3),(p.Y/1000).toFixed(3)].join(',')).join('L')+'Z').join(' ');
  return '<svg xmlns="http://www.w3.org/2000/svg" width="'+g.w+'mm" height="'+g.h+'mm" viewBox="0 0 '+g.w+' '+g.h+'"><path fill="none" stroke="#777" stroke-width="0.14" d="'+paths([g.outline])+'"/><path fill="#111" fill-rule="evenodd" d="'+paths(g.areas[j])+'"/><path fill="white" stroke="#db553a" stroke-width=".12" d="'+paths(g.holes)+'"/></svg>';
}
function kit(g,board,gap){
  const files={'placa.stl':board};
  const enc=fflate.strToU8,notes=[];
  const names=['frente','verso'];
  for(const [i,face] of names.entries()){
    if(!g.active[i]&&i)continue;
    files['guia_'+face+'.svg']=enc(svg(g,i));
    if(!g.raised&&g.active[i]){
      const sl=Geo.press(g,i,gap);
      if(sl){
        try{files['prensador_'+face+'.stl']=Geo.stl(Geo.mesh(sl,g.h));}
        catch(e){notes.push('Prensador da face '+face+' indisponível. '+e.message);}
      }else notes.push('Não restaram linhas para o prensador da face '+face+' com a folga atual.');
    }
  }
  const parts=[];
  {
    for(const sl of g.slices){
      const part={base:'nucleo',front:'frente',back:'verso'}[sl.kind];
      const tris=Geo.mesh([sl],g.h);
      parts.push({name:part,detail:g.raised?sl.kind!=='base':sl.kind==='base'&&g.count>0,tris});
      if(g.slices.length>1)files['partes/'+part+'.stl']=Geo.stl(tris);
    }
  }
  files['placa.3mf']=make3MF(parts,state.color,state.detail||'#e78a47');
  if(state.box?.enabled){
    if(!housing)throw Error(caseFailure||'Confira a caixa no painel Caixa.');
    files['caixa.stl']=Caixa.output(housing);
    files['MONTAGEM_CAIXA.txt']=enc(Caixa.notes(housing));
    notes.push('Kit gerado com a placa e a caixa. Imprima as duas peças separadamente.');
  }
  files['projeto.json']=enc(projectText());
  files['LEIA-ME.txt']=enc([
    'CircuITO | Wil, Coordenador do Fab Lab Livre SP',state.name,
    'Placa '+plateDims(g)+' | Cor de referência '+state.color+' | '+(g.raised?'Relevo':'Canal')+' de '+format(g.dz)+' mm.',
    'Para uma cor, use placa.stl. As medidas estão em milímetros.',
    'O arquivo placa.3mf traz as peças alinhadas e as cores de referência. Confira a escolha de filamentos no fatiador.',
    'Como alternativa, quando houver trilhas, carregue apenas os STL de partes/ juntos como um objeto com várias peças. Preserve a origem comum. Atribua os filamentos no fatiador. O STL não guarda a cor.',
    g.raised?'O relevo sustenta a fita de cobre. Recorte-a seguindo o guia.':'O núcleo forma o piso dos canais. A segunda cor cobre o entorno. Assente a fita com um prensador virado sobre a respectiva face. Alinhe as bordas. Folga lateral nominal de '+format(gap)+' mm por lado. Detalhes menores que o dobro da folga podem sumir do prensador.',
    'Guia SVG em escala 1:1, olhando diretamente para a face correspondente. Desative o ajuste à página. Preto = cobre, vermelho = furos.',
    'O arquivo projeto.json inclui as imagens reduzidas. Não o compartilhe se houver dados privados.',
    'Confira a separação das trilhas e as dimensões no fatiador. Imprima uma amostra e ajuste as folgas. Use pilhas com baixa corrente e supervisão. Verifique a continuidade com a alimentação desligada. Nunca conecte à rede elétrica.',
    ...g.warnings,...notes].join('\r\n'));
  return {bytes:fflate.zipSync(files,{level:5}),notes};
}
$('export').onclick=()=>{
  const g=geometry;
  const warnings=[...g.warnings];
  if(state.sides.some(s=>s.image?.auto))warnings.push('A extração segue os pixels. Verifique textos, símbolos e cruzamentos antes de usar a placa.');
  const description=g.raised?'3MF colorido, STL por partes, guias SVG e projeto editável.':'3MF colorido, STL por partes, prensador para canais compatíveis, guias SVG e projeto editável.';
  const configured=!!state.box?.enabled,hasCase=configured||inCase;
  const problem=hasCase?(caseFailure||housing?.issues[0]||''):'';
  if(problem)warnings.push('Caixa indisponível. '+problem);
  if(hasCase&&housing)warnings.push(...housing.warnings);
  const caseOption=hasCase&&housing&&!problem?choice('onlyCase','box','Baixar STL da caixa',
    [housing.W,housing.H,housing.Z].map(format).join(' × ')+' mm · caixa aberta com quatro pilares.'):'';
  modal(hasCase?'Exportar projeto':'Exportar placa','<p><strong id="exportname"></strong> · Placa '+plateDims(g)+'<br>'+g.drills.length+' furos · '+g.count+' regiões de cobre no total</p>'+
    (warnings.length?'<p class="note warn">'+warnings.join(' ')+'</p>':'')+
    choice('single','file-box',hasCase?'Baixar STL da placa':'Baixar STL','Placa completa em milímetros. Arquivo sem cor.')+
    caseOption+choice('zip','file-archive','Baixar kit de impressão (.zip)',(configured?'Placa e caixa em STL separados. ':'')+description)+
    (!g.raised?'<label class="row">Folga lateral do prensador<span class="unit"><input type="number" id="gap" min=".05" max=".8" step=".05" value=".2"><em>mm</em></span></label>':'')+
    '<p class="note" role="status" aria-live="polite" id="report">A prévia simula a fita. Revise os caminhos e confira os furos e a escala no fatiador. O programa não valida o circuito elétrico.</p>'+
    '<button class="plain" hidden id="cancelExport">Cancelar exportação</button>');
  $('exportname').textContent=state.name;
  if($('onlyCase'))$('onlyCase').onclick=saveHousing;
  if(problem&&configured)$('zip').disabled=true;
  const one=$('single'),bundle=$('zip'),cancel=$('cancelExport'),report=$('report');
  for(const id of ['single','zip'])$(id).onclick=async()=>{
    const task=new AbortController();
    const cancelJob=()=>task.abort();
    const status=text=>{report.textContent=text;};
    dialog.addEventListener('close',cancelJob,{once:true});
    window.addEventListener('pagehide',cancelJob,{once:true});
    cancel.onclick=()=>{cancelJob();close();};
    cancel.hidden=!document.body.dataset.flask;
    one.disabled=bundle.disabled=true;
    const caseButton=$('onlyCase');if(caseButton)caseButton.disabled=true;
    report.classList.remove('warn');
    status('Conferindo a malha e gerando o arquivo…');
    let timedOut=false;
    const timeout=setTimeout(()=>{timedOut=true;cancelJob();},240000);
    try{
      const gap=g.raised||id==='single'?0:number($('gap'));
      await new Promise(r=>setTimeout(r,35));
      task.signal.throwIfAborted();
      const board=await exportBoard(g,task.signal,status);
      task.signal.throwIfAborted();
      if(!dialog.open||!report.isConnected)return;
      let notes=[];
      if(id==='single')download(stem()+'.stl',board,'model/stl');
      else{
        const result=kit(g,board,gap);notes=result.notes;
        download(stem()+'_kit.zip',result.bytes,'application/zip');
      }
      close();message(notes.join(' ')||'Arquivo gerado. Confira a peça no fatiador.',4500);
    }catch(e){
      if(task.signal.aborted&&!timedOut)return;
      report.classList.add('warn');
      status(timedOut?'Tempo de espera esgotado. Inicie outra exportação.':
        e instanceof TypeError?'Conexão interrompida. Confira a rede e tente novamente.':'Falha na exportação. '+e.message);
    }finally{
      clearTimeout(timeout);
      dialog.removeEventListener('close',cancelJob);
      window.removeEventListener('pagehide',cancelJob);
      cancel.hidden=true;
      one.disabled=false;bundle.disabled=!!(problem&&configured);if(caseButton)caseButton.disabled=false;
    }
  };
};
