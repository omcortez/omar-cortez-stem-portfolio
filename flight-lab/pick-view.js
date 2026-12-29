// Project the measured field in the same camera as Flight Lab's other levels.
// All paint is procedural so student devices do not need the STEP assembly or WebGL.
const pickInk={red:"#fa475c",blue:"#3895ff",white:"#e2eaf5"};
function paintPick(v,s,view,reticle){
 const p=s.p,c=v.ctx,W=v.w,H=v.h,a=s.target;
 v.sim=s;v.view=view;v.isDusk=false;v.bay=true;
 let angle=p.yaw,tilt=.48,back=.91,up=.62;
 v.lens=Math.min(W*.87,H*.95);
 if(view===1){up=.015;back=-.074;tilt=.14;v.lens*=.83}
 if(view===2){up=Math.max(.05,.55-p.z);back=0;tilt=PI/2;v.lens*=.78}
 v.ex=p.x-back*sin(angle);v.ey=p.y-back*cos(angle);v.ez=p.z+up;
 if(view===3){
   angle=0;v.ex=0;v.ey=-1.64;v.ez=4.1;
   tilt=.89;v.lens=Math.min(W*.845,H*1.25)
 }
 if(view===4){
   v.ex=v.pilotSpot===1?-1.65:v.pilotSpot===2?1.65:(s.side?1.1:-1.1);v.ey=-.92;v.ez=1.52;
   const x=p.x-v.ex,y=p.y-v.ey;
   angle=heading(x,y)*.88;tilt=Math.atan2(v.ez-p.z,hypot(x,y))*.86;v.lens*=1.12
 }
 v.cx=W*.5;v.cy=H*(view===3?.45:view===0?.45:.49);
 v.st=sin(tilt);v.ct=cos(tilt);v.cs=cos(angle);v.sn=sin(angle);
 c.save();c.fillStyle=v.grad(0,H,"#0a192a","#263e53","#112535");c.fillRect(0,0,W,H);
 const line=(u,b,col,w=1)=>v.line(u,b,col,w),rect=(...u)=>v.rect(...u);
 const w=84*inch,d=2*w,edge="#9aaec2",steel="#455566";
 const diamond=(x,y,r,z,col,stroke=null,lw=1)=>v.poly([[x+r,y,z],[x,y+r,z],[x-r,y,z],[x,y-r,z]],col,stroke,lw);
 // Walls of a small indoor gym, with high windows and a safety strip.
 rect(0,w,8,8,-.025,"#20364b");
 for(let i=0;i<4;i++){
   const A=i*PI/2,T=(u,z)=>[cos(A)*u+sin(A)*4.5,w-sin(A)*u+cos(A)*4.5,z];
   if(v.ex*sin(A)+(v.ey-w)*cos(A)>=4.5)continue;
   for(let j=-4;j<4;j++){
     const x=j*1.125,b=x+1.125;
     v.poly([T(x,0),T(b,0),T(b,4.7),T(x,4.7)],j%2?"#2c4054":"#30455a","#203044");
     v.poly([T(x+.05,2.5),T(b-.05,2.5),T(b-.05,3.32),T(x+.05,3.32)],"#a6c9d7","#132839",3);
     line(T(x+.56,2.5),T(x+.56,3.32),steel,2);line(T(x,2.89),T(b,2.89),steel,2);
     line(T(x,.36),T(b,.36),i%2?"#52e9d5":"#ffb253",4);
   }
 }
 for(let i=-5;i<=5;i++){
   line([i*.61,-1,0],[i*.61,d+1,0],"#294459");
   line([-3.1,w+i*.61,0],[3.1,w+i*.61,0],"#294459")
 }
 rect(0,w,w+.91,w+.91,-.002,"#142b4233","#5a788c",1.4);
 rect(0,w,w,w,0,"#8398aa","#dfecf8",2);
 for(let i=0;i<6;i++)for(let j=0;j<6;j++){
   let x=(i-2.5)*.6096,y=w+(j-2.5)*.6096;
   rect(x,y,.3048,.3048,.001,(i+j)%2?"#132536":"#162b3c","#3e5366",1);
   for(let k=-1;k<2;k++){
     line([x-.012,y+k*.152,.003],[x+.012,y+k*.152,.003],"#466175");
     line([x,y+k*.152-.012,.003],[x,y+k*.152+.012,.003],"#466175")
   }
 }
 for(const k of [-1,1]){
   const col=k<0?pickInk.red:pickInk.blue;
   rect(k*w/2,.151,w/2-.009,.136,.004,k<0?"#99293e":"#1b61ab");
   rect(k*w/2,.276,w/2-.009,.012,.005,col);
   rect(k*1.99,w,.128,w-.33,.004,"#39546a");
   for(let i=0;i<12;i++)rect(k*1.99,.53+i*.29,.033,.034,.006,col);
   v.label(k<0?"01    /    RED":"02    /    BLUE",k*.92,.135,.01,.068,"#f5fbff")
 }
 for(let i=0;i<28;i++)rect((i-13.5)*.1524,d-.155,.076,.135,.004,i%2?"#eff6ff":"#36495b");
 const jobs=[],depth=q=>v.tr([q.x,q.y,q.z])[2],queue=(q,draw,bias=0)=>jobs.push([depth(q)+bias,draw]);
 // The open metal rack rails stay below the loads.
 for(const [lo,hi,sign,h] of [[-.49,.49,1,.1],[-.89,-.49,-1,.05],[.49,.89,-1,.05]]){
   const P=(x,b,z)=>[x+b, w+sign*(x-b),z];
   for(const b of [-.033,.033]){
     line(P(lo,b,h),P(hi,b,h),"#091422",6);line(P(lo,b,h),P(hi,b,h),"#a6b9cb",2.2);
     for(const x of [lo,hi])line(P(x,b,.01),P(x,b,h),edge,3)
   }
   for(let j=0;j<=4;j++)line(P(lerp(lo,hi,j/4),.033,h),P(lerp(lo,hi,j/4),-.033,h),edge,2)
 }
 for(const g of [...pickPads,...pickGoals]){
   const {x,y,z,r,kind,color}=g,col=pickInk[color];
   v.disc(x+.03,y,.007,r+.044,r+.043,"#020c1777");
   queue(g,()=>{
     if(!kind||kind==="platform"){
       diamond(x,y,r,.01,"#0f1b2e",col,2);
       for(const k of [-1,1])for(const b of [-1,1]){
         let X=x+k*r*.41,Y=y+b*r*.41;
         v.box(X,Y,0,.013,.013,z,"#728398");
         line([X,Y,.034],[X,Y,.12],col,3)
       }
       diamond(x,y,r,z-.019,"#152232",steel,2);
       diamond(x,y,r,z,col,"#f8fcff",1.4);
       diamond(x,y,r*.83,z+.001,"#13243946","#ffffffa0",1);
       if(kind)v.box(x,y,z,.06,.06,.003,"#354868");
       else{
         v.ring(x,y,z+.002,.123,.006,"#ffffff");
         for(const k of [-.041,.041])rect(x+k,y,.01,.053,z+.003,ice);
         rect(x,y,.041,.009,z+.003,ice)
       }
     }else if(kind==="pole"){
       v.disc(x,y,.012,.117,.117,col);
       for(let i=0;i<12;i++){
         const cone=(j,r,h)=>[x+r*cos(j*PI/6),y+r*sin(j*PI/6),h];
         v.poly([cone(i,.108,.016),cone(i+1,.108,.016),cone(i+1,.025,.093),cone(i,.025,.093)],mixColor(col,.62+.33*Math.abs(cos(i*PI/9))))
       }
       v.box(x,y,.08,.0107,.0107,z-.08,col,ice);
       v.disc(x,y,z,.014,.014,"white",col,1)
     }else if(kind==="zone"){
       rect(x,y,r,.191,.014,"#061324",edge,2);
       for(let b of [-1,1]){
         v.box(x+b*r,y,0,.01,.192,z,"#c0d1db");v.box(x,y+.191*b,z-.021,r,.008,.021,ice)
       }
       v.poly([[x-r,y-.19,.01],[x+r,y-.19,.01],[x+r,y-.19,z],[x-r,y-.19,z]],"#dbefff3c",ice);
       v.label("DROP",x,y-.199,.105,.052,ice)
     }else{
       v.disc(x,y,.009,r,r,"#061425",col,2);
       for(let i=0;i<8;i++){
         const wall=(j,R,h)=>[x+R*cos(j*PI/4),y+R*sin(j*PI/4),h];
         line(wall(i,.099,0),wall(i,.099,z-.08),col,2);
         v.poly([wall(i,.099,z-.08),wall(i+1,.099,z-.08),wall(i+1,r,z),wall(i,r,z)],col+"90",col,1)
       }
       v.ring(x,y,z,r+.006,.018,col);v.ring(x,y,z,r,.004,ice)
     }
   },.023)
 }
 for(const r of pickRings){
   queue(r,()=>{
     const {x,y,z}=r;
     const loop=R=>Array.from({length:7},(_,i)=>[x,y+R*1.15*cos(i*PI/3),z+R*sin(i*PI/3)]);
     const col=x<0?pickInk.red:pickInk.blue;
     const left=loop(.195).map(([X,Y,Z])=>[X-.01,Y,Z]),right=left.map(([X,Y,Z])=>[X+.02,Y,Z]);
     for(let i=0;i<6;i++)v.poly([left[i],left[i+1],right[i+1],right[i]],mixColor(col,i%3===1?1:.7));
     v.poly(loop(.195).concat(loop(.174).reverse()),col,"#f9feff88",.9);
     for(const b of [-1,1])v.box(x,y+b*.09,.005,.028,.02,.018,col)
   })
 }
 for(const o of s.cargo){
   if(o.state==="removed"||view===2&&o===s.load)continue;
   const {x,y,z,r}=o,col=pickInk[o.color];
   if(o.state==="waiting")v.disc(x+.006,y,.009,r*1.18,r,"#04091199",null,1,10);
   queue(o,()=>{
     if(!o.ball){
       const h=o.state==="waiting"?.008:.058,Z=o.state==="waiting"?o.base+.005:z-r;
       v.box(x,y,Z,r,r,h,col);
       rect(x,y,r*.62,r*.62,Z+h+.001,"#d7e5eb",col,.8);rect(x,y,r*.23,r*.23,Z+h+.002,col)
     }else{
       for(let j=0;j<3;j++){
         const arc=R=>Array.from({length:17},(_,i)=>{
           const m=cos(i*PI/8)*R,n=sin(i*PI/8)*R;
           return [x+(j===1?0:m),y+(j===1?m:j===0?n:0),z+(j===0?0:n)]
         });
         v.poly(arc(r).concat(arc(.696*r).reverse()),col,mixColor(col,.79),.6)
       }
     }
   },-.065)
 }
 if(a&&!s.done){
   const z=a.base??a.z;
   const radius=a.r===undefined?.1:a.kind==="pole"?.097:a.r+.032;
   v.ring(a.x,a.y,z+.005,Math.max(.084,radius),.008,gold);
   if(view!==2&&s.active){
     const q=v.point(a.x,a.y,z+.125);
     if(q){c.fillStyle=gold;c.beginPath();c.moveTo(q[0],q[1]+4);c.lineTo(q[0]-6,q[1]-5);c.lineTo(q[0]+6,q[1]-5);c.fill()}
   }
 }
 for(const d of [s,s.buddy]){
   if(!d)continue;
   const t=d.p;
   const q=pickSurface(t)+.009;
   v.disc(t.x,t.y,q,.109,.092,"#01081284");
   if(d===s&&s.active&&view!==1){
     queue({x:t.x,y:t.y,z:q},()=>{
       if(view===3||view===4){c.save();c.setLineDash([4,5]);line([t.x,t.y,t.z],[t.x,t.y,q+.004],"#8dfff1aa",1.4);c.restore()}
       v.ring(t.x,t.y,q+.001,.089,.008,cyan)
     },-.12)
   }
   if(d===s&&(view===1||view===2))continue;
   queue(t,()=>{
     v.sim=d;v.drone();v.sim=s;
     if(d!==s)v.label("P2",t.x,t.y,t.z+.115,.056,ice)
   },-.1)
 }
 jobs.sort((a,b)=>b[0]-a[0]).forEach(j=>j[1]());
 const q=v.point(p.x,p.y,p.z);
 if(view===2||view===1&&reticle){
   const x=v.cx,y=v.cy;
   c.strokeStyle=cyan;c.lineWidth=2;c.beginPath();c.arc(x,y,15,0,TAU);
   for(let i of [-1,1]){c.moveTo(x+7*i,y);c.lineTo(x+25*i,y);c.moveTo(x,y+7*i);c.lineTo(x,y+25*i)}c.stroke()
 }else if(q&&(view===4||view===3)){
   const size=Math.max(16,.146*v.lens/depth(p));c.strokeStyle=cyan;c.lineWidth=2;
   for(let i of [-1,1])for(let j of [-1,1]){
     const x=q[0]+i*size,y=q[1]+j*size*.78;
     c.beginPath();c.moveTo(x-i*7,y);c.lineTo(x,y);c.lineTo(x,y-j*7);c.stroke()
   }
 }
 c.restore()
}
function pickMap(canvas,s,large){
 const c=canvas.getContext("2d"),w=canvas.width,h=canvas.height,b=Math.min(w,h),k=.91*b/s.field.d;
 c.fillStyle="#0c1a2b";c.fillRect(0,0,w,h);
 c.save();c.translate(w/2,h/2+b*.455);c.scale(k,-k);
 const box=(x,y,u,r,col)=>{c.fillStyle=col;c.fillRect(x-u,y-r,2*u,2*r)};
 const dot=(o,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(o.x,o.y,r,0,TAU);c.fill()};
 const W=s.field.w;
 box(0,W,W,W,"#1c3349");
 for(let i=0;i<7;i++){box((i-3)*.6096,W,.006,1.83,"#375069");box(0,W+(i-3)*.6096,1.83,.006,"#375069")}
 for(const g of [...pickPads,...pickGoals]){
   const col=pickInk[g.color],r=Math.max(.11,g.r);
   if(g.kind==="tower"||g.kind==="pole"){dot(g,r,col);dot(g,.055,"#14293b")}
   else box(g.x,g.y,r,g.d||r,col);
   if(large){c.save();c.translate(g.x,g.y+.3);c.scale(1/k,-1/k);c.textAlign="center";c.fillStyle=ice;c.font="bold "+b*.032+"px Arial";c.fillText(g.kind||"Launch",0,0);c.restore()}
 }
 for(const r of pickRings)box(r.x,r.y,.035,.165,gold);
 for(const o of s.cargo)if(o.state==="waiting")dot(o,.05,pickInk[o.color]);
 for(const d of [s,s.buddy])if(d){
   const p=d.p;c.save();c.translate(p.x,p.y);c.rotate(-p.yaw);
   c.beginPath();c.moveTo(0,.22);c.lineTo(.124,-.13);c.lineTo(0,-.08);c.lineTo(-.124,-.13);c.closePath();c.fillStyle=d===s?cyan:gold;c.fill();c.strokeStyle="#051426";c.lineWidth=.027;c.stroke();c.restore()
 }
 c.restore()
}
