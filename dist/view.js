/* Projeção ortográfica da mesma pilha de polígonos usada pelo STL.
   O verso é observado girando a placa em torno do eixo vertical. */
class View {
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext('2d');
    this.edit=false;this.copper=true;this.side=0;this.grid=true;
    this.reset();
    const texture=document.createElement('canvas');texture.width=texture.height=160;
    const tx=texture.getContext('2d');
    let seed=926;const rand=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
    for(let i=0;i<12500;i++){tx.fillStyle=rand()>.48?'#ffffff18':'#021d2818';tx.fillRect(rand()*160,rand()*160,1.1,1.1);}
    this.texture=this.ctx.createPattern(texture,'repeat');
  }
  reset(){this.angle=-.36;this.tilt=.71;this.zoom=1;this.dx=this.dy=0;}
  map(x,y,z=0){
    const {A,B,D,E,X,Y,Z}=this.m;
    return [A*x+D*y+X,B*x+E*y+Y-Z*z];
  }
  unmap(x,y){
    const {A,B,D,E,X,Y}=this.m;
    return [(E*(x-X)-D*(y-Y))/(A*E-B*D),(A*(y-Y)-B*(x-X))/(A*E-B*D)];
  }
  draw(g=this.g,s=this.s){
    if(!g)return;
    this.g=g;this.s=s;
    const c=this.ctx,el=this.canvas,w=el.clientWidth,h=el.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2.5,(window.devicePixelRatio||1)*1.3);
    if(el.width!==Math.round(w*ratio)||el.height!==Math.round(h*ratio)){el.width=Math.round(w*ratio);el.height=Math.round(h*ratio);}
    c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h);
    const edit=this.edit, side=this.side, flip=side?-1:1;
    const angle=edit?0:this.angle,tilt=edit?0:this.tilt;
    const cos=Math.cos(angle),sin=Math.sin(angle),tc=Math.cos(tilt),ts=Math.sin(tilt);
    const spanX=Math.abs(cos*g.w)+Math.abs(sin*g.h),spanY=Math.abs(sin*g.w)+Math.abs(cos*g.h);
    const W=w<285?w*.88:w-(edit?40:Math.max(36,w*.115)),H=w<285?h*.87:Math.max(80,h-(edit?(w<640?235:275):(w<640?124:144)));
    const k=this.zoom*Math.min(W/spanX,H/(tc*spanY+ts*g.thickness),!edit?Math.min(w,h)*1.04/Math.max(g.w,g.h):Infinity);
    const A=k*cos*flip,B=k*sin*tc*flip,D=-k*sin,E=k*cos*tc,Z=k*ts;
    const X=w/2+this.dx-(A*g.w+D*g.h)/2;
    const Y=h/2+this.dy+(edit?(w<640?0:1):0)+Z*g.thickness/2-(B*g.w+E*g.h)/2;
    this.m={A,B,D,E,X,Y,Z,k};
    const paths=(loops,z)=>{
      const p=new Path2D();
      for(const loop of loops){
        loop.forEach((q,i)=>p[i?'lineTo':'moveTo'](...this.map(q.X/1000,q.Y/1000,z)));
        p.closePath();
      }
      return p;
    };
    function fill(p,col){c.fillStyle=col;c.fill(p,'evenodd');}
    function outline(p,col,width){c.strokeStyle=col;c.lineWidth=width;c.stroke(p);}
    const tint=(hex,f,add=0)=>'rgb('+[1,3,5].map(i=>Math.round(Math.max(0,Math.min(255,parseInt(hex.slice(i,i+2),16)*f+add)))).join(',')+')';
    const grad=(cols,direction=1)=>{
      let q=c.createLinearGradient(w*.13,h*(direction===1?.17:.84),w*.81,h*(direction===1?.85:.12));
      cols.forEach((col,i)=>q.addColorStop(i/(cols.length-1),col));return q;
    };
    const board=s.color,glaze=grad([tint(board,1.1,13),tint(board,1.03,5),board,tint(board,.91),tint(board,.82)]);
    const copper=grad(['#d57942','#ffbc82','#f49e5e','#ffdbad','#e88a49','#ffc387','#e69052','#ffcb96'],-1);
    const metal=this.copper&&!edit;
    const top=g.thickness, floor=top-(g.active[side]?g.dz:0);
    const plate=paths(g.plate,floor);
    const bottom=paths([g.outline],0);
    const walls=(loops,z0,z1,color,shade=1)=>{
      if(edit||z1<=z0)return;
      let faces=[];
      for(const l of loops){
        let a=l[l.length-1];
        for(const b of l){
          const x=a.X/1000,y=a.Y/1000,u=b.X/1000,v=b.Y/1000;
          const p=this.map(x,y,z0),q=this.map(u,v,z0);
          let dx=q[0]-p[0],dy=(q[1]-p[1])/tc;
          if(dx*flip<0){
            let d=Math.hypot(dx,dy);
            let br=(.48+.23*(dy*flip/d)+.08*Math.abs(dx/d))*shade;
            faces.push([p,q,this.map(u,v,z1),this.map(x,y,z1),tint(color,br)]);
          }
          a=b;
        }
      }
      faces.sort((a,b)=>a[0][1]+a[1][1]-b[0][1]-b[1][1]);
      for(const [p,q,r,t,col] of faces){
        c.beginPath();c.moveTo(...p);c.lineTo(...q);c.lineTo(...r);c.lineTo(...t);c.closePath();
        c.fillStyle=c.strokeStyle=col;c.lineWidth=.65;c.fill();c.stroke();
      }
    };
    const shadow=(path,blur,dy,color)=>{
      c.save();c.shadowColor=color;c.shadowBlur=blur*ratio;c.shadowOffsetY=dy*ratio;
      fill(path,board);c.restore();
    };
    if(edit){
      shadow(bottom,12,4,'#0a283625');fill(bottom,'#fbfdfc');
      const raw=this.reference;
      c.save();c.clip(bottom);
      c.transform(A,B,D,E,X,Y);
      if(raw&&this.showPhoto){
        const {img,box}=raw;
        c.globalAlpha=.54;
        if(side){c.translate(g.w,0);c.scale(-1,1);}
        c.drawImage(img,box.x,box.y,box.w,box.h);c.globalAlpha=1;
      }
      if(this.grid){
        for(const step of [1,5]){
          if(k*step<4)continue;
          c.beginPath();
          for(let x=0;x<=g.w;x+=step){c.moveTo(x,0);c.lineTo(x,g.h);}
          for(let y=0;y<=g.h;y+=step){c.moveTo(0,y);c.lineTo(g.w,y);}
          c.strokeStyle=step===1?'#477a7818':'#477a782f';c.lineWidth=1/k;c.stroke();
        }
      }
      c.restore();
      outline(bottom,'#567973',1);
      if(this.ghost)fill(paths(g.areas[1-side],0),'#6c72cd55');
      fill(paths(g.areas[side],0),'#e58a43e8');
      outline(paths(g.areas[side],0),'#874823',1);
      fill(paths(g.holes,0),'#f2f6f5');outline(paths(g.holes,0),'#183b36',1.4);
      if(this.preview){
        const p=paths(this.preview.paths,0);fill(p,this.preview.cut?'#ba2b3788':'#0686799a');outline(p,'#083b35',1);
      }
      return;
    }
    // Sombra no plano de apoio e faces laterais, de trás para a frente.
    c.lineJoin='round';
    c.save();c.translate(0,2);
    shadow(bottom,27,21,'#18382f33');shadow(bottom,9,6,'#152d2733');c.restore();
    walls(g.plate,0,floor,board);
    fill(plate,glaze);
    c.save();c.globalAlpha=.46;fill(plate,this.texture);c.restore();
    outline(plate,'#ffffff45',.85);
    const tracks=paths(g.areas[side],g.raised?top:floor);
    if(g.active[side]&&g.raised){
      c.save();c.clip(plate,'evenodd');shadow(paths(g.areas[side],floor),Math.max(1,k*.38),k*.18,'#031916ab');c.restore();
      walls(g.areas[side],floor,top,metal?'#d87a3b':board,1.14);
      fill(tracks,metal?copper:grad([tint(board,1.12,16),tint(board,1.03,9)]));
      outline(tracks,metal?'#ffdbaf':'#ffffff66',Math.min(1.15,k*.16));
    }else if(g.active[side]){
      fill(tracks,metal?copper:tint(board,.58));
      walls(g.rest[side],floor,top,board,.86);
      const high=paths(g.rest[side],top);fill(high,glaze);
      c.save();c.globalAlpha=.46;fill(high,this.texture);c.restore();outline(high,'#ffffff54',.85);
    }
    if(metal){c.save();c.globalAlpha=.23;fill(tracks,this.texture);c.restore();}
  }
}
