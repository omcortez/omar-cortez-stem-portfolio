 shell(){
   if(this.view===2)return;
   const sim=this.sim,{w,d,h}=sim.field;
   // Recessed clerestory windows, structural ribs and light strips.
   if(this.bay&&this.ez<h){
     this.rect(0,d/2,w,d/2,h,"#233748");
     for(let i=-w+1.5;i<w;i+=4.5){
       this.rect(i,d/2,1.27,d/2,h-.08,"#a6ccd9");
       this.rect(i,d/2,1.15,d/2,h-.09,"#dcf4fc");
       for(let j=0;j<d;j+=1.4)this.rect(i,j,1.25,.025,h-.12,"#7295ad");
     }
     for(let i=-w+1;i<w;i+=2.25)this.rect(i,d/2,.057,d/2,h-.14,"#1a2c3a");
     for(let i=0;i<=d;i+=4.1){
       this.poly([[-w,i,h],[w,i,h],[w,i,h-.42],[-w,i,h-.42]],"#182734");
       this.rect(0,i,w,.085,h-.42,"#456176");
       this.line([-w,i,h-1],[w,i,h-1],"#172534",4);
       for(let j=-w;j<w-2;j+=2.5){
         this.line([j,i,h-.42],[j+1.23,i,h-1],"#233847",2.3);
         this.line([j+1.23,i,h-1],[j+2.5,i,h-.42],"#233847",2.3);
       }
       for(let side of [-1,1]){
         let x=side*w*.54;
         this.rect(x,i,2.25,.16,h-1.05,"#1b3041");
         this.rect(x,i,2.1,.112,h-1.1,"#f7feff");
         this.halo(x,i,h-1.12,3,.65,"#e3fbff6b");
       }
     }
   }
   const parts=[[-w,d,1,0,2*w], [w,0,-1,0,2*w],[-w,0,0,1,d],[w,d,0,-1,d]];
   for(const [x,y,dx,dy,l] of parts){
     if((x-this.ex)*dy-(y-this.ey)*dx>0)continue;
     const P=(v,z)=>[x+dx*v,y+dy*v,z],Q=(a,z,b,t,col)=>this.poly([P(a,z),P(b,z),P(b,t),P(a,t)],col);
     const n=Math.ceil(l/4.1),unit=l/n;
     if(!this.bay){
       Q(0,-.1,l,.65,"#293949");Q(0,.12,l,.23,"#ffb459");Q(0,.61,l,.72,"#ceeaf0");
       for(let i=0;i<n;i++){let v=i*unit;
         Q(v,0,v+.12,2.55,"#314658");Q(v,2.4,v+.12,2.56,"#ffbe63");
         this.line(P(v,2.3),P(v+unit,2.3),"#283844aa",2);
         this.line(P(v,1.45),P(v+unit,1.45),"#28384488",1);
       }
       continue;
     }
     const wall=dx?"#50667a":"#415769",high=h-1.3;
     Q(0,-.1,l,high-2.5,wall);Q(0,high,l,h,"#2c4356");
     Q(0,0,l,.86,"#243647");Q(0,.83,l,.91,"#1c3042");
     Q(0,.95,l,1.04,"#ffaf45");Q(0,1.07,l,1.12,"#f4e8d8");
     Q(0,high-2.65,l,high-2.46,"#1a3040");Q(0,high-2.78,l,high-2.66,"#7895aa");
     for(let i=0;i<n;i++){
       let a=i*unit,b=a+unit;
       Q(a+.09,1.28,b-.09,high-2.93,i%3===1?"#576e80":"#445968");
       for(let u=1;u<9;u++)Q(a+u*unit/9-.014,1.33,a+u*unit/9+.025,high-2.95,"#30475a67");
       Q(a,high-2.46,b,high,"#cfefff48");
       Q(a,high-1.87,b,high-1.81,"#45647a");Q(a,high-.66,b,high-.61,"#476377");
       for(let j=1;j<=3;j++)Q(a+unit*j/4-.019,high-2.54,a+unit*j/4+.028,high,"#375064");
       Q(a-.09,0,a+.13,h,"#1a3042");Q(a+.1,0,a+.17,h,"#6f8da4");
       Q(a-.12,.02,a+.18,1.39,"#26394a");Q(a-.14,.11,a+.2,.33,"#f6a53a");
       Q(a+.54,high-3.06,b-.54,high-2.98,"#f5feff");
       this.halo(...P((a+b)/2,high-3.04),2.65,.43,"#bdedff70");
       if(i%3===1){
         Q(a+.4,0,b-.4,3.62,"#203241");Q(a+.5,0,b-.5,3.37,"#34495b");
         for(let u=0;u<=3.37;u+=.24)Q(a+.52,u,b-.52,u+.026,"#536a7a");
         for(let u=0;u<3;u++)Q(a+.65+u*.82,2.26,a+1.31+u*.82,2.63,"#86abbc");
         Q(a+.52,3.4,b-.52,3.52,"#ef962e");
       }else if(Math.abs(dy)>0){
         let m=(a+b)/2;
         Q(m-.97,1.14,m+.97,high-2.95,"#233847");
         for(let z of [1.7,2.25,2.8]){
           this.poly([P(m-.53,z),P(m,z+.33),P(m+.53,z),P(m+.53,z+.29),P(m,z+.62),P(m-.53,z+.29)],i%3?"#f29b40":"#4dccc9");
         }
       }
     }
     if(dx){
       let m=l*.5;
       Q(m-3.48,0,m+3.48,high-2.52,"#233748");
       Q(m-3.3,0,m+3.3,high-2.56,"#293f53");
       Q(m-3.34,.45,m-3.26,high-2.67,cyan);Q(m+3.26,.45,m+3.34,high-2.67,cyan);
       for(let s of [-1,1]){
         for(let i=0;i<3;i++){
           let a=m+s*(1.62+i*.37);
           this.poly([P(a,1.44),P(a+s*.24,1.44),P(a+s*.79,3.08),P(a+s*.55,3.08)],i===0?"#f2ac47":"#607d92");
         }
       }
       this.label(sim.skills?"FT":sim.index===0?"01":"04",...P(m,2.45),2.15,"#e0f2f8");
       this.label("O W L   /   F L I G H T",...P(m,1.21),.24,"#91b7c9");
     }
   }
   if(this.view!==2){
     const c=this.ctx,hr=this.hor;
     c.fillStyle=this.grad(hr-this.h*.46,hr+this.h*.28,"#d2eefe00","#c4e2f322","#cce5f000");c.fillRect(0,0,this.w,this.h);
   }
 }
 pad(o,hot=false){
   const home=o===this.sim.home,drop=o.label==="DROP",r=o.r,x=o.x,y=o.y;
   const col=o.color?ice:drop?gold:hot?cyan:home?"#e6f5ff":"#a5bfd0";
   if(o.color&&hot)this.ring(x,y,.004,r+.16,.10,cyan);
   this.disc(x,y,.005,r+.07,r+.07,"#102738c2");
   this.disc(x,y,.006,r,r,o.color?ledHex(palette[o.color]):"#30495a");
   this.ring(x,y,.01,r,.035,col);
   this.ring(x,y,.012,r*.86,.054,col);
   if(drop)this.ring(x,y,.016,.61,.21,gold);
   for(let i=0;i<12;i++)this.ring(x,y,.011,r-.04,.078,i%3===0?(drop?ice:gold):col,5,i*PI/6+.044,(i+1)*PI/6-.044);
   if(home){
     for(let s of [-1,1])this.rect(x+s*.36,y,.097,.6,.012,col);
     this.rect(x,y,.398,.099,.012,col);
     for(let s of [-1,1])this.poly([[x-.19,y+.89*s,.01],[x,y+1.02*s,.01],[x+.19,y+.89*s,.01]],s===1?gold:col);
   }else if(!drop){
     const strokes={A:[[-.4,-.6,0,.6],[.4,-.6,0,.6],[-.23,-.14,.23,-.14]],
     B:[[-.32,-.6,-.32,.6],[-.32,.6,.22,.6],[.22,.6,.4,.43],[.4,.43,.4,.2],[.4,.2,.22,0],[.22,0,-.32,0],[.22,0,.4,-.2],[.4,-.2,.4,-.43],[.4,-.43,.22,-.6],[.22,-.6,-.32,-.6]],
     C:[[.36,.6,-.34,.6],[-.34,.6,-.34,-.6],[-.34,-.6,.36,-.6]]};
     if(!strokes[o.label])this.label(o.label,x,y,.025,.9,col);
     for(let [a,b,u,v] of strokes[o.label]||[]){
       let m=hypot(a-u,b-v),dx=(b-v)/m*.073,dy=(u-a)/m*.073;
       this.poly([[x+a-dx,y+b-dy,.02],[x+a+dx,y+b+dy,.02],[x+u+dx,y+v+dy,.02],[x+u-dx,y+v-dy,.02]],col,col,2);
     }
   }
   if(hot)this.halo(x,y,.1,r*1.6,r*.6,drop?"#ffc92c51":"#42f9e43b");
 }
 blocksPilot([x,y,w,d,h],p){
   // Intersect the sight line with the box. Leave nearby, unobstructing scenery opaque.
   let near=0,far=1;
   for(const [start,end,low,high] of [[this.ex,p.x,x-w,x+w],[this.ey,p.y,y-d,y+d],[this.ez,p.z,0,h]]){
     const delta=end-start;
     if(Math.abs(delta)<1e-8){if(start<low||start>high)return false;continue}
     const a=(low-start)/delta,b=(high-start)/delta;
     near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b));
     if(near>far)return false;
   }
   return true
 }
 obstacle([x,y,w,d,h],i){
   const col=i%2?"#ca6435":"#486880";
   this.box(x,y,0,w,d,h,col,mixColor(col,1.23));
   let r=(this.ex<x?-1:1),s=(this.ey<y?-1:1);
   for(let j=-.88;j<.9;j+=.16){
     if(Math.abs(this.ey-y)>d)this.line([x+w*j,y+s*d,.13],[x+w*j,y+s*d,h-.1],"#101e2c6e",2.9);
     if(Math.abs(this.ex-x)>w)this.line([x+w*r,y+d*j,.13],[x+w*r,y+d*j,h-.1],"#0d273c6e",2.9);
   }
   for(let z of [h-.1,h*.24]){
     if(Math.abs(this.ey-y)>d)this.line([x-w,y+s*d,z],[x+w,y+s*d,z],"#12293b",3);
     if(Math.abs(this.ex-x)>w)this.line([x+w*r,y-d,z],[x+w*r,y+d,z],"#12293b",3);
   }
   for(let a of [-1,1])for(let b of [-1,1])this.box(x+a*w,y+b*d,h-.25,.085,.085,.28,"#ffbe62");
   if(this.ez>h)this.rect(x,y,w*.94,d*.94,h+.01,null,"#dfefff6b",1);
 }
 gate(o,i){
   const sim=this.sim,active=i===sim.count,cleared=i<sim.count;
   const col=active?cyan:cleared?"#78a9b5":"#ff9144";
   const trim=active?"#d2fffd":cleared?"#aac3cd":"#ffd493";
   const {x,y,z,r}=o,a=cos(o.a),b=sin(o.a);
   const facing=Math.sign((this.ex-x)*b+(this.ey-y)*a)||1;
   let pos=(u,t,depth)=>[x+u*a+depth*b*facing,y-u*b+depth*a*facing,z+t];
   let ringPt=(angle,rad,depth)=>pos(sin(angle)*rad,cos(angle)*rad,depth);
   let mid=this.tr([x,y,z]);if(mid[2]<-r-.4||Math.abs(mid[0])>Math.max(0,mid[2])*this.cx/this.lens+r*2.5)return;
   for(let s of [-1,1]){
     const u=s*r*.68,ht=-r*.714;
     this.poly([pos(u-.044,-z,0),pos(u+.044,-z,0),pos(u+.044,ht,0),pos(u-.044,ht,0)],"#223547");
     this.poly([pos(u-.016,-z,0),pos(u+.016,-z,0),pos(u+.016,ht,0),pos(u-.016,ht,0)],"#92a8b0");
     this.box(x+u*a,y-u*b,0,.19,.12,.08,"#273c4e",col);
   }
   const size=this.lens*r/Math.max(.01,mid[2]),n=size>63?48:24;
   const rim=(r0,r1,d0,d1,color,start=0,end=TAU,steps=n)=>{
     const pts=[];
     for(let j=0;j<=steps;j++)pts.push(ringPt(lerp(start,end,j/steps),r0,d0));
     for(let j=steps;j>=0;j--)pts.push(ringPt(lerp(start,end,j/steps),r1,d1));
     this.poly(pts,color);
   };
   if(mid[2]>.8&&active)this.glow(...this.px(mid),size*1.57,size*1.44,"#34ebf333");
   if(Math.abs((this.ex-x)*b+(this.ey-y)*a)>.14){
     rim(r+.12,r-.12,-.12,-.12,"#152a39");
     for(let k=0;k<16;k++){
       let u=k*TAU/16,v=u+TAU/16+.008;
       const outside=((this.ex-x)*a-(this.ey-y)*b)*sin((u+v)/2)+(this.ez-z)*cos((u+v)/2)>r;
       let radius=outside?r+.12:r-.12;
       rim(radius,radius,-.12,.115,outside?"#203a4a":active?"#158e9d":cleared?"#4e737d":"#a14a2a",u,v,n/16|0||1);
     }
   }
   rim(r+.123,r-.126,.116,.116,"#142737");
   rim(r+.108,r-.106,.118,.118,cleared?"#3f6270":col);
   rim(r+.018,r-.045,.119,.119,trim);
   if(active){rim(r+.056,r+.013,.12,.12,"#a1fffc");rim(r-.08,r-.103,.12,.12,"#17c9c2")}
   for(let j=0;j<12;j++){
     const u=j*TAU/12,t=j%3===0?.069:.025;
     rim(r+.131,r-.131,.125,.125,"#263947",u-t,u+t,2);
     if(size>43){
       rim(r+.084,r-.084,.128,.128,"#486379",u-t*.68,u+t*.68,2);
       if(j%3===0)rim(r+.047,r-.047,.131,.131,trim,u-t*.55,u+t*.55,1);
     }
   }
   if(active&&size>26&&mid[2]>1)for(let j=0;j<12;j++)this.halo(...ringPt((j+.5)*TAU/12,r,.12),.54,.54,"#38eee541");
   if(mid[2]>1.55&&this.view!==2&&size>19){
     let q=this.point(x,y,z+r+.19);
     if(q&&!(q[0]<Math.min(323,this.w*.39)&&q[1]<178)&&!(q[0]>this.w-241&&q[1]<130)){
       if(Math.abs(q[0]-this.cx)<110&&q[1]<94)q[1]=94;
       if(this.view===4){
         const p=sim.p,[px,py]=this.point(p.x,p.y,p.z);
         if(Math.abs(px-q[0])<42&&Math.abs(py-q[1])<43)q[1]=py-48;
       }
       let scale=clamp(size*.158,13,25),c=this.ctx;
       c.save();c.translate(...q);c.beginPath();c.roundRect(-scale*1.12,-scale*.74,scale*2.24,scale*1.48,scale*.25);
       c.fillStyle=active?cyan:"#142632";c.fill();c.lineWidth=1.2;c.strokeStyle=col;c.stroke();
       c.fillStyle=active?"#07313d":ice;c.font="900 "+scale+"px Arial";c.textAlign="center";c.textBaseline="middle";
       c.fillText(cleared?"✓":numbered(i+1),0,1);c.restore();
     }
   }
 }
 cargo(o){
   const {x,y,z}=o;
   const tint=o.color&&ledHex(palette[o.color]);
   this.box(x,y,z-.17,.215,.215,.32,tint||"#f59532",tint||"#ffbe52");
   for(let k of [-1,1]){
     this.box(x+.118*k,y,z-.18,.021,.22,.34,"#253845");
     this.box(x,y+.118*k,z-.18,.22,.021,.342,"#253845");
   }
   this.disc(x,y,z+.167,.099,.099,ice);
   if(o.state==="waiting"&&this.view!==2)this.label(numbered(o.i+1),x,y,z+.58,.25,ice);
 }
