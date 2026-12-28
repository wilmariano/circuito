/* A fila recebe primeiro apenas um pedido de vaga. A foto e o projeto
   não são enviados. O ticket vai em cabeçalho, fora da URL. */
(function(root){
  'use strict';
  const ticketHeader='X-CircuITO-Ticket';
  function wait(ms,signal){
    return new Promise((resolve,reject)=>{
      if(signal.aborted){reject(signal.reason);return;}
      const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel);resolve();},ms);
      function cancel(){clearTimeout(timer);reject(signal.reason);}
      signal.addEventListener('abort',cancel,{once:true});
    });
  }
  async function checked(path,options){
    const response=await fetch(path,{...options,cache:'no-store'});
    if(!response.ok){
      const data=await response.json().catch(()=>({}));
      const fallback={
        413:'Malha grande demais. Reduza os detalhes da imagem.',
        429:'A fila está cheia. Aguarde alguns segundos e tente novamente.',
        410:'A reserva expirou. Inicie outra exportação.',
        503:'Servidor ocupado. Tente novamente em instantes.'
      };
      throw Error(data.erro||fallback[response.status]||'Falha de comunicação com o servidor.');
    }
    return response;
  }
  async function exportSTL(tris,signal,report){
    if(tris.length>260000)throw Error('A malha supera 260 mil triângulos. Reduza os detalhes da imagem.');
    let ticket=null,finished=false;
    const release=()=>{
      if(!ticket||finished)return;
      const key=ticket;ticket=null;
      fetch('./api/fila',{method:'DELETE',headers:{[ticketHeader]:key},keepalive:true}).catch(()=>{});
    };
    const abort=()=>release();
    signal.addEventListener('abort',abort,{once:true});
    try{
      signal.throwIfAborted();
      report('Solicitando uma vaga para exportar…');
      const join=await checked('./api/fila',{method:'POST',headers:{'X-CircuITO-Fila':'1'},signal});
      let info=await join.json();
      ticket=info.ticket;
      const headers={[ticketHeader]:ticket};
      let delay=300;
      while(info.estado==='aguardando'){
        report('Você está na posição '+info.posicao+' da fila. A placa continua neste navegador até chegar sua vez.');
        await wait(delay,signal);
        delay=Math.min(1200,delay+200);
        info=await (await checked('./api/fila',{headers,signal})).json();
      }
      signal.throwIfAborted();
      if(!ticket||info.estado!=='liberado')throw Error('Não foi possível reservar uma vaga.');
      report('Sua vez! Enviando a malha e verificando o STL…');
      const raw=new ArrayBuffer(36*tris.length),v=new DataView(raw);
      let i=0;
      for(const t of tris)for(const p of t)for(const n of p){v.setFloat32(i,n,true);i+=4;}
      const response=await checked('./api/stl',{method:'POST',signal,
        headers:{...headers,'Content-Type':'application/octet-stream'},body:raw});
      const data=new Uint8Array(await response.arrayBuffer());
      if(data.length!==84+50*tris.length)throw Error('O arquivo chegou incompleto. Tente novamente.');
      finished=true;
      return data;
    }finally{
      signal.removeEventListener('abort',abort);
      release();
    }
  }
  root.CircuITOFila={exportSTL};
})(globalThis);
