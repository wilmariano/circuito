/* Vista ortográfica local das malhas STL. O teste de profundidade por
   pixel deixa ver o interior pelos recortes, mesmo sem WebGL ou internet. */
class VistaCaixa {
  constructor(){
    this.layer=document.createElement('canvas');
    this.ctx=this.layer.getContext('2d');
    this.plates=new WeakMap();
    this.buffer=null;
  }
  draw(view,c,g,s,mode,moving=false){
    const canvas=view.canvas,w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const open=mode==='open',exploded=mode==='lift';
    const ratio=Math.min(moving?.9:1.75,Math.sqrt((moving?830000:2900000)/(w*h)));
    const W=Math.round(w*ratio),H=Math.round(h*ratio);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
    const ctx=view.ctx;ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);
    if(this.layer.width!==W||this.layer.height!==H||!this.buffer){
      this.layer.width=W;this.layer.height=H;
      this.buffer=this.ctx.createImageData(W,H);this.depth=new Float32Array(W*H);
      this.mat=new Uint8Array(W*H);
    }
    const depth=this.depth,mat=this.mat,pixels=this.buffer.data;
    depth.fill(-Infinity);pixels.fill(0);mat.fill(0);
    const a=view.angle,t=view.tilt,ca=Math.cos(a),sa=Math.sin(a),ct=Math.cos(t),st=Math.sin(t);
    const lift=exploded?Math.min(72,Math.max(25,c.H*.62)):0;
    const zmax=open?c.Z:c.fullHeight+lift;
    const spanX=Math.abs(ca*c.W)+Math.abs(sa*c.H);
    const spanY=(Math.abs(sa*c.W)+Math.abs(ca*c.H))*ct+st*zmax;
    const cap=w<625?160:170;
    const k=ratio*view.zoom*Math.min(w*.88/spanX,Math.max(90,h-cap)/spanY);
    const X=W/2+view.dx*ratio,Y=H/2+(view.dy+(w<625?12:1))*ratio;
    function project(x,y,z){
      x-=c.W/2;y-=c.H/2;z-=zmax/2;
      const ry=sa*x+ca*y;
      return [X+k*(ca*x-sa*y),Y+k*(ct*ry-st*z),k*(st*ry+ct*z)];
    }
    // Sombra no plano de apoio
    ctx.save();ctx.shadowColor='#18362e52';ctx.shadowBlur=21*ratio;ctx.shadowOffsetY=13*ratio;
    ctx.beginPath();
    for(const p of c.outer[0]){const q=project(p.X/1000,p.Y/1000,0);ctx.lineTo(q[0],q[1]);}
    ctx.closePath();ctx.fillStyle='#173a3644';ctx.fill();ctx.restore();
    const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
    const colors=[[],rgb(c.b.color),rgb(s.color),[248,162,94]];
    function paint(tris,isLid){
      const dx=isLid?c.inset:0,dy=isLid?c.inset:0,dz=isLid?c.lidZ+lift:0;
      const height=isLid?g.h:c.H;
      const map=v=>project(v[0]+dx,height-v[1]+dy,v[2]+dz);
      for(const tri of tris){
        const p=map(tri[0]),q=map(tri[1]),r=map(tri[2]);
        const ax=q[0]-p[0],ay=q[1]-p[1],az=q[2]-p[2];
        const bx=r[0]-p[0],by=r[1]-p[1],bz=r[2]-p[2];
        const area=ax*by-ay*bx;if(area>=-1e-7)continue;
        const x0=Math.max(0,Math.ceil(Math.min(p[0],q[0],r[0]))),x1=Math.min(W-1,Math.floor(Math.max(p[0],q[0],r[0])));
        const y0=Math.max(0,Math.ceil(Math.min(p[1],q[1],r[1]))),y1=Math.min(H-1,Math.floor(Math.max(p[1],q[1],r[1])));
        if(x0>x1||y0>y1)continue;
        const nx=az*by-ay*bz,ny=ax*bz-az*bx,nz=-area;
        const nr=Math.sqrt(nx*nx+ny*ny+nz*nz),up=(-ny*st+nz*ct)/nr;
        const z=(tri[0][2]+tri[1][2]+tri[2][2])/3;
        const metal=isLid&&view.copper&&g.active[0]&&(g.raised?z>g.coreMax+.00001:Math.abs(z-g.coreMax)<.00001&&up>.95);
        const idx=isLid?(metal?3:2):1;
        const col=colors[idx];
        let shade=.63+.53*(-.52*nx-.66*ny+.45*nz)/nr;
        let gleam=up>.99?8:0;
        if(!isLid){
          if(z<=c.b.wall+.01&&up>.99)shade*=.77;
          if(Math.abs(up)<.2){
            // A normal em relação ao centro distingue o interior da superfície externa.
            const x=p[0]-X, y=(p[1]-Y)*ct+p[2]*st;
            shade*=nx*x+(ny*ct+nz*st)*y<0?.7:1.16;
          }
          if(z>c.Z-.001)gleam+=13;
        }
        const ua=by/area,ub=-ay/area,va=-bx/area,vb=ax/area;
        const denom=.0000002;
        for(let y=y0;y<=y1;y++){
          let u=(x0-p[0])*ua+(y-p[1])*va,v=(x0-p[0])*ub+(y-p[1])*vb;
          for(let x=x0,i=y*W+x;x<=x1;x++,i++,u+=ua,v+=ub){
            if(u < -denom||v < -denom||u+v>1+denom)continue;
            const d=p[2]+u*az+v*bz;if(d<depth[i])continue;
            depth[i]=d;mat[i]=idx;
            const off=4*i;
            const l=shade*(1.11-.16*x/W-.04*y/H);
            const add=gleam+(metal?11*Math.cos((x+2*y)*14/W):0)+((x*373+y*41+x*y*13)%11-5)*.62;
            pixels[off]=col[0]*l+add;pixels[off+1]=col[1]*l+add;pixels[off+2]=col[2]*l+add;pixels[off+3]=255;
          }
        }
      }
    }
    paint(Caixa.triangles(c),false);
    if(!open){
      if(!this.plates.has(g))this.plates.set(g,Geo.mesh(g.slices,g.h));
      paint(this.plates.get(g),true);
    }
    // Luz na borda e oclusão nas arestas internas.
    const dist=Math.max(2,Math.round(2*ratio));
    for(let y=dist;y<H-dist;y++)for(let i=y*W+dist;i<(y+1)*W-dist;i++){
      if(!mat[i])continue;
      const p=4*i,z=depth[i];
      const edge=(depth[i-1]<z-4||depth[i-W]<z-4||mat[i]===3&&(mat[i-1]!==3||mat[i-W]!==3));
      const occluded=depth[i-dist]>z+dist*2.2||depth[i-dist*W]>z+dist*2.2;
      if(!edge&&!occluded)continue;
      const bright=edge?(mat[i]===3?38:24):0,dim=occluded?.72:1;
      for(let j=0;j<3;j++)pixels[p+j]=pixels[p+j]*dim+bright;
    }
    this.ctx.putImageData(this.buffer,0,0);ctx.drawImage(this.layer,0,0);
    if(exploded){
      ctx.save();ctx.lineWidth=ratio;ctx.setLineDash([4*ratio,4*ratio]);ctx.strokeStyle='#31635996';
      for(const [x,y] of c.axes){
        const a=project(x,y,c.seat),b=project(x,y,c.seat+lift);
        ctx.beginPath();
        for(let t=0;t<=1;t+=.008){
          const X=a[0],Y=a[1]+(b[1]-a[1])*t,D=a[2]+(b[2]-a[2])*t;
          if(D<depth[Math.round(Y)*W+Math.round(X)]-1)ctx.moveTo(X,Y);
          else ctx.lineTo(X,Y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
