/* Comandos do painel. A configuração viaja no mesmo JSON do projeto. */
const housingView=new VistaCaixa();
let inCase=false,caseMode='open',housing=null,caseFailure='',caseFrame=0;
function refreshCase(){
  housing=null;caseFailure='';
  if(!state.box)return;
  try{housing=Caixa.build(state,geometry);}
  catch(e){caseFailure=e.message;}
  const b=state.box;
  for(const k of Object.keys(Caixa.ranges))$('b-'+k).value=b[k];
  for(const k of ['enabled','port'])$('b-'+k).checked=b[k];
  $('b-side').value=b.side;$('b-color').value=b.color;
  $('portOptions').hidden=!b.port;
  const warnings=housing?[...housing.issues,...housing.warnings]:[caseFailure];
  if(housing){
    const c=housing;
    const dims=[c.W,c.H,c.Z].map(format).join(' × ')+' mm';
    $('caseSummary').textContent='Placa de '+format(state.w)+' × '+format(state.h)+' mm como tampa. Altura montada de '+format(c.fullHeight)+' mm, sem componentes.';
    $('bossText').textContent='4 pilares com furo cego de '+format(c.boreDepth)+' mm de profundidade. Furos da tampa Ø 3,2 mm. Ajuste o furo-guia ao parafuso para plástico.';
    $('portText').textContent='Largura central disponível de '+format(c.portLimit)+' mm. Desloque a partir do centro. Valores positivos movem à direita, olhando de fora.';
    $('ventText').textContent=c.slots+' fendas por lado de '+format(c.slotWidth)+' × '+format(c.length)+' mm. '+(c.ventSides[0]==='left'?'Fileira baixa à esquerda e alta à direita.':'Fileira baixa na frente e alta na traseira.');
    if(inCase)$('dims').textContent=dims;
  }
  $('caseWarning').hidden=!warnings.length;$('caseWarning').textContent=warnings.join(' ');
  $('caseDirect').disabled=$('caseSave').disabled=!housing||!!housing.issues.length;
}
function showCase(){
  if(!state.mount||!state.box){
    const ok=change(()=>{
      state.mount=true;
      if(!state.box)state.box=Caixa.defaults(state);
    });
    if(!ok)return;
  }
  if(view.edit)edit(false);
  inCase=true;
  $('settings').hidden=true;$('housing').hidden=false;
  $('stage').classList.add('caseMode');
  for(const id of ['caseViews','caseDirect','turnBox'])$(id).hidden=false;
  active($('caseTab'),true);active($('editor'),false);
  canvas.setAttribute('aria-label','Caixa da placa em 3D. Arraste para girar.');
  view.side=0;view.preview=null;gesture=null;
  refreshCase();setCaseMode('open');
}
function leaveCase(){
  inCase=false;cancelAnimationFrame(caseFrame);
  $('settings').hidden=false;$('housing').hidden=true;
  $('stage').classList.remove('caseMode');
  for(const id of ['caseViews','caseDirect','turnBox'])$(id).hidden=true;
  active($('editor'),true);active($('caseTab'),false);
  edit(false);render();
}
function setCaseMode(mode){
  caseMode=mode;view.reset();view.angle=caseAngle();
  view.tilt=mode==='open'?.91:mode==='lift'?1.06:.87;
  for(const b of document.querySelectorAll('[data-case]'))active(b,b.dataset.case===mode);
  draw();
}
function caseAngle(){
  return ({front:-.54,right:1.04,back:Math.PI-.54,left:-Math.PI/2-.54})[state.box?.side]??-.54;
}
function drawCase(){
  cancelAnimationFrame(caseFrame);
  if(!housing)return;
  const current=housing;
  const paint=()=>{
    if(!inCase||current!==housing)return;
    try{housingView.draw(view,current,geometry,state,caseMode,!!gesture);}
    catch(e){
      if(caseMode!=='open'){
        message('Revise a malha da tampa. '+e.message);
        setCaseMode('open');
      }else{
        const ctx=canvas.getContext('2d');ctx.setTransform(1,0,0,1,0,0);
        ctx.clearRect(0,0,canvas.width,canvas.height);
        $('caseWarning').hidden=false;$('caseWarning').textContent=e.message;
        $('caseDirect').disabled=$('caseSave').disabled=true;
      }
    }
  };
  if(gesture)caseFrame=requestAnimationFrame(paint);else paint();
}
function saveHousing(){
  try{
    if(!housing)throw Error(caseFailure||'Revise o encaixe da placa.');
    download(stem()+'_caixa.stl',Caixa.output(housing),'model/stl');
    if(dialog.open)close();
    message('Caixa gerada. Imprima o fundo na mesa, com a abertura para cima.');
  }catch(e){
    if(dialog.open&&$('report'))$('report').textContent=e.message;
    else message(e.message);
  }
}
function wireCase(){
  $('caseTab').onclick=()=>{if(!inCase)showCase();else setCaseMode(caseMode);};
  $('turnBox').onclick=()=>{view.angle+=Math.PI/2;draw();};
  for(const btn of document.querySelectorAll('[data-case]'))btn.onclick=()=>setCaseMode(btn.dataset.case);
  $('caseDirect').onclick=$('caseSave').onclick=saveHousing;
  $('caseDefault').onclick=()=>{
    change(()=>{state.box=Caixa.defaults(state);});setCaseMode('open');
  };
  for(const [key,[min,max]] of Object.entries(Caixa.ranges)){
    const node=$('b-'+key);node.min=min;node.max=max;
    node.onchange=()=>{
      const ok=change(()=>{
        const val=number(node);
        if(key==='slots'&&!Number.isInteger(val))throw Error('Use uma quantidade inteira de fendas.');
        state.box[key]=Math.round(val*100)/100;
      });
      if(ok&&housing?.issues.length)message(housing.issues[0]);
    };
  }
  for(const k of ['color','enabled','port','side']){
    const el=$('b-'+k);
    el.onchange=()=>{
      change(()=>{state.box[k]=el.type==='checkbox'?el.checked:el.value;});
      if(k==='side'){view.angle=caseAngle();draw();}
    };
  }
}
