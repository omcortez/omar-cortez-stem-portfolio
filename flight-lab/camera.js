// Software perspective renderer. The Chromebook only needs a 2D canvas.
const cyan="#43f6ed", gold="#ffb348", ice="#ecfbff", slate="#263c4e";
const mixColor=(base,factor)=>"rgb("+[1,3,5].map(n=>Math.round(parseInt(base.slice(n,n+2),16)*factor)).join(",")+")";
const numbered=i=>String(i).padStart(2,"0");
// Education fields use metres. Outside the boundary the aircraft cannot fly through the observer.
function pilotEye(field,spot=0){
 const side=spot===1?-1:spot===2?1:0;
 return {x:side*(field.w+1),y:side?field.d*.20:-1,z:1.524};
}
class Camera {
 constructor(canvas){
   this.canvas=canvas;this.ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:true});this.glows={};this.pilotSpot=0;this.quality=1;this.resize();
 }
 resize(){
   let c=this.canvas; this.w=c.clientWidth;this.h=c.clientHeight;
   let scale=this.quality*Math.min(window.devicePixelRatio||1,1.6,1640/this.w,1000/this.h);
   c.width=Math.max(1,Math.round(this.w*scale));c.height=Math.max(1,Math.round(this.h*scale));
   this.ctx.setTransform(c.width/this.w,0,0,c.height/this.h,0,0);
 }
 set(sim,view){
   this.sim=sim;this.view=view;let p=sim.p,f=sim.field;
   this.isDusk=sim.index===1;this.bay=f.indoor;
   let yaw=p.yaw,back=2.68,up=1.19,tilt=.165+.085*clamp((p.z-ground)/1.35,0,1);
   this.lens=Math.min(this.h*.89,this.w*.89);
   if(view===1){back=-.28;up=.04;tilt=.065;this.lens*=.87}
   if(view===2){back=0;up=.03;tilt=PI/2;this.lens*=.72}
   if(view===3){back=4.7;up=3.9;tilt=.49}
   if(sim.skills){
     if(view===0||view===5){back=3.18;up=2.35;tilt=.43;this.lens*=.87}
     if(view===5)yaw=0;
     if(view===1){back=.03;tilt=.02;this.lens*=.84}
     if(view===3){back=3.65;up=7.1;tilt=1.035;this.lens*=.89}
   }
   this.ex=p.x-sin(yaw)*back;this.ey=p.y-cos(yaw)*back;this.ez=p.z+up;
   if(view===2)this.ez=Math.max(1.8,p.z);
   if(sim.skills&&view===4){
     // The pilot stays at eye level on the west sideline, even when the drone leaves the mat.
     const eye=stationEye(sim.station);
     this.ex=eye.x;this.ey=eye.y;this.ez=eye.z;
     const dx=p.x-eye.x,dy=p.y-eye.y,r=hypot(dx,dy);
     const angle=heading(dx,dy),lean=clamp(normalize(PI/2-angle),-.98,.98);
     yaw=angle+lean*.32*clamp((dx+.5)/1.4,0,1);
     tilt=Math.atan2(eye.z-p.z,Math.max(.01,r))*.78;
     this.lens=Math.min(this.h*(sim.stationMode?.87:.78),this.w*.7)*clamp(.79+r*.027,.86,1.29);
   }
   if(!sim.skills&&view===4){
     // The pilot only turns and looks up/down. Nose movement never rotates the horizon.
     const eye=pilotEye(f,this.pilotSpot);
     this.ex=eye.x;this.ey=eye.y;this.ez=eye.z;
     const dx=p.x-eye.x,dy=p.y-eye.y,r=hypot(dx,dy);
     const ahead=heading(-eye.x,f.d*.38-eye.y),angle=heading(dx,dy);
     yaw=angle+clamp(normalize(ahead-angle)*.19,-.16,.16);
     tilt=Math.atan2(eye.z-p.z,r)*.81;
     this.lens=Math.min(this.h*1.1,this.w*.95);
   }
   this.cx=this.w*.5;this.cy=this.h*.5;this.ct=cos(tilt);this.st=sin(tilt);this.cs=cos(yaw);this.sn=sin(yaw);
   this.hor=this.cy-this.lens*Math.tan(tilt);
 }
 tr([x,y,z]){
   x-=this.ex;y-=this.ey;z-=this.ez;
   let a=x*this.cs-y*this.sn,b=y*this.cs+x*this.sn;
   return [a,-this.st*b-this.ct*z,this.ct*b-this.st*z];
 }
 px(a){return [this.cx+this.lens*a[0]/a[2],this.cy+this.lens*a[1]/a[2]]}
 point(x,y,z){let a=this.tr([x,y,z]);return a[2]>.05?this.px(a):null}
 clipped(a,b){let t=(.045-a[2])/(b[2]-a[2]);return [lerp(a[0],b[0],t),lerp(a[1],b[1],t),.045]}
 poly(points,fill,stroke=null,lw=1){
   let verts=[],minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
   let prev=this.tr(points[points.length-1]);
   for(let i=0;i<points.length;i++){
     let v=this.tr(points[i]);
     if((prev[2]>=.045)!==(v[2]>=.045))verts.push(this.clipped(prev,v));
     if(v[2]>=.045)verts.push(v);prev=v;
   }
   if(verts.length<3)return;
   for(let i=0;i<verts.length;i++){
     const q=verts[i]=this.px(verts[i]);minX=Math.min(q[0],minX);maxX=Math.max(q[0],maxX);
     minY=Math.min(minY,q[1]);maxY=Math.max(maxY,q[1]);
   }
   if(minX>this.w||minY>this.h||maxX<0||maxY<0)return;
   this.path(verts,fill,stroke,lw);
 }
 path(verts,fill,stroke=null,lw=1){
   const c=this.ctx;
   c.beginPath();c.moveTo(verts[0][0],verts[0][1]);
   for(let i=1;i<verts.length;i++)c.lineTo(verts[i][0],verts[i][1]);
   c.closePath();if(fill){c.fillStyle=fill;c.fill()}
   if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke()}
 }
 line(a,b,color,size=1){
   let u=this.tr(a),v=this.tr(b);
   if(u[2]<.045&&v[2]<.045)return;
   if(u[2]<.045)u=this.clipped(u,v);if(v[2]<.045)v=this.clipped(v,u);
   const m=this.px(u),n=this.px(v),c=this.ctx;
   if((m[0]<0&&n[0]<0)||(m[1]<0&&n[1]<0)||(m[0]>this.w&&n[0]>this.w)||(m[1]>this.h&&n[1]>this.h))return;
   c.strokeStyle=color;c.lineWidth=size;c.beginPath();c.moveTo(...m);c.lineTo(...n);c.stroke();
 }
 rect(x,y,w,d,z,col,line=null,sw=1){this.poly([[x-w,y-d,z],[x+w,y-d,z],[x+w,y+d,z],[x-w,y+d,z]],col,line,sw)}
 disc(x,y,z,rx,ry,col,stroke=null,sw=1,n=40){
   let pts=[];for(let i=0;i<n;i++){let a=i*TAU/n;pts.push([x+cos(a)*rx,y+sin(a)*ry,z])}
   this.poly(pts,col,stroke,sw)
 }
 ring(x,y,z,r,t,col,n=48,a=0,b=TAU){
   let pts=[];for(let i=0;i<=n;i++){let v=a+(b-a)*i/n;pts.push([x+r*cos(v),y+r*sin(v),z])}
   for(let i=n;i>=0;i--){let v=a+(b-a)*i/n;pts.push([x+(r-t)*cos(v),y+(r-t)*sin(v),z])}
   this.poly(pts,col);
 }
 grad(top,bot,...stops){
   let g=this.ctx.createLinearGradient(0,top,0,bot);
   stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g;
 }
 glow(x,y,w,h,color){
   if(!isFinite(w)||!isFinite(h)||w<.3||h<.3||x+w<0||x-w>this.w||y+h<0||y-h>this.h)return;
   if(w>this.w*2||h>this.h*2)return;
   let tile=this.glows[color];
   if(!tile){
     tile=this.glows[color]=document.createElement("canvas");tile.width=tile.height=96;
     let t=tile.getContext("2d"),g=t.createRadialGradient(48,48,0,48,48,48);
     g.addColorStop(0,color);g.addColorStop(1,"transparent");t.fillStyle=g;t.fillRect(0,0,96,96);
   }
   this.ctx.drawImage(tile,x-w,y-h,w*2,h*2)
 }
 halo(x,y,z,w,h,color){
   let a=this.tr([x,y,z]);if(a[2]<.1)return;
   this.glow(...this.px(a),this.lens*w/a[2],this.lens*h/a[2],color);
 }
 label(s,x,y,z,size,color,angle=0){
   let v=this.tr([x,y,z]);if(v[2]<.23)return;
   let [a,b]=this.px(v),px=this.lens*size/v[2];if(px<5||a<-px*4||a>this.w+px*4||b<-px||b>this.h+px)return;
   let c=this.ctx;c.save();c.translate(a,b);c.rotate(angle);c.font="900 "+px+"px Arial, sans-serif";
   c.textAlign="center";c.textBaseline="middle";c.fillStyle=color;c.fillText(s,0,0);c.restore()
 }
 box(x,y,z,w,d,h,col,top=null){
   let a=x-w,b=x+w,j=y-d,k=y+d,t=z+h;
   if(this.ey<j||this.ey>k){
     let u=this.ey<j?j:k;this.poly([[a,u,z],[b,u,z],[b,u,t],[a,u,t]],mixColor(col,.82));
   }
   if(this.ex<a||this.ex>b){
     let u=this.ex<a?a:b;this.poly([[u,j,z],[u,k,z],[u,k,t],[u,j,t]],mixColor(col,.65));
   }
   if(this.ez>t)this.rect(x,y,w,d,t,top||col);
 }
 sky(){
   const c=this.ctx,w=this.w,h=this.h,y=this.hor,dusk=this.isDusk;
   if(this.view===2||this.bay&&this.ez<h&&this.hor<-this.h*.16){c.fillStyle="#9cc4dd";c.fillRect(0,0,w,h);return}
   c.fillStyle=this.grad(y-h*.53,y+h*.05,...(dusk?["#344778","#bf8492","#ffd4a5"]:["#5089b7","#99c7df","#f2fcfa"]));
   c.fillRect(0,0,w,h);
   let offset=this.view===4?heading(this.sn,this.cs):this.sim.p.yaw;
   let sun=this.cx+this.lens*Math.tan(-.53-offset);
   if(cos(-.53-offset)>0){
     this.glow(sun,y-.14*h,h*.52,h*.52,dusk?"#fff4ada1":"#ffffffb0");
     c.fillStyle=dusk?"#fff5d3":"#fff";c.beginPath();c.arc(sun,y-.14*h,h*.044,0,TAU);c.fill();
   }
   for(let n=0;n<3;n++){
     let pts=[[0,h]];
     for(let x=-10;x<w+31;x+=28){
       let a=Math.atan((x-this.cx)/this.lens)+offset;
       let yy=y+h*(n*.046-.113+sin(8*a+2*n)*.027+sin(17*a-2*n)*.022+cos(58*a)*.011);
       pts.push([x,yy]);
     }
     pts.push([w,h]);
     this.path(pts,dusk?["#c69094","#9b7b8f","#656886"][n]:["#b4d0df","#94b7ce","#7c99af"][n]);
   }
   for(let n=0;n<95;n++){
     let a=TAU*n/95-offset;if(cos(a)<.44)continue;
     let x=this.cx+this.lens*Math.tan(a),sy=h*(.046+.045*(.5+.5*sin(n*155))+(n%13===2?.07:0)),ww=h*(.036+.04*Math.abs(sin(n*53)));
     c.fillStyle=dusk?"#565574":"#7892a3";c.fillRect(x,y+h*.038-sy,ww,sy+.1*h);
     c.fillStyle=dusk?"#ffcd8cab":"#e2f2f650";for(let i=0;i<sy/h*72;i++)c.fillRect(x+2,y+h*.048-sy+i*h*.013,ww*.56,h*.002);
   }
 }
 floor(){
   const f=this.sim.field,c=this.ctx,w=this.w,h=this.h;
   let top=this.view===2?0:this.hor;
   let g=this.bay?this.grad(top,h,"#879caf","#526579","#374e63","#213749"):this.grad(top,h,...(this.isDusk?["#b69590","#836f7b","#45495d"]:["#9aaeb9","#67818e","#405464"]));
   c.fillStyle=g;c.fillRect(0,top,w,h-top+1);
   if(this.bay){
    for(let i=0;i<6;i++)this.glow((.02+i*.192)*w,h*.67,w*.146,h*.4,i%2?"#b5e6ff23":"#cde5ff40");
   }
   const edge=f.w-1;
   this.rect(0,f.d*.5,edge,f.d*.5-1,0,"#142e432e","#d7faff55",1);
   for(let x=-f.w;x<=f.w;x+=2)this.line([x,0,0],[x,f.d,0],"#0c202e58",.8);
   for(let y=0;y<=f.d;y+=2)this.line([-f.w,y,0],[f.w,y,0],"#102c3b66",.9);
   if(this.sim.skills)return;
   for(let s of [-1,1]){
     this.rect(s*edge,f.d*.5,.047,f.d*.5-1,0,"#dde5eaad");
     this.rect(s*(edge+.31),f.d*.5,.18,f.d*.5-1,0,"#ffb34d");
     for(let i=1;i<f.d;i+=1.3)this.poly([[s*(edge+.13),i,0],[s*(edge+.5),i+.37,0],[s*(edge+.5),i+.8,0],[s*(edge+.13),i+.43,0]],"#27323f");
     for(let x of [2.25,7.85]){
       this.rect(s*x,f.d*.5,.026,f.d*.5-1,0,x===2.25?"#e6f9ff9a":"#e6f9ff45");
       if(x===2.25)for(let i=2;i<f.d-1;i+=1.55)this.rect(s*(x+.13),i,.044,.27,0,"#e0faff8c");
     }
     for(let y=2;y<f.d;y+=4){
       for(let x=2;x<edge;x+=2){
         this.line([s*x-.092,y,.003],[s*x+.092,y,.003],"#d5f1fe52",1.5);
         this.line([s*x,y-.092,.003],[s*x,y+.092,.003],"#d5f1fe52",1.5);
       }
     }
   }
   for(let y of [1,f.d-1])this.rect(0,y,edge,.06,0,"#e1eff9c0");
   if(f.type==="race"){
     let a=[0,4];
     for(let gate of [...f.gates,this.sim.home]){
       const dx=gate.x-a[0],dy=gate.y-a[1],l=hypot(dx,dy),nx=dx/l,ny=dy/l;
       for(let i=.4;i<l;i+=1.04){
         let x=a[0]+nx*i,y=a[1]+ny*i;
         this.line([x,y,.01],[x+nx*.5,y+ny*.5,.01],"#d9f3ff83",1.8);
       }
       for(let t of [-.38,0,.38]){
         let i=l*.52+t;
         let pos=(u,v)=>[a[0]+nx*(i+v)+ny*u,a[1]+ny*(i+v)-nx*u,.01];
         this.poly([pos(0,.15),pos(.36,-.06),pos(.36,-.22),pos(0,0),pos(-.36,-.22),pos(-.36,-.06)],"#d1eaff9e");
       }
       a=[gate.x,gate.y];
     }
   }
 }
