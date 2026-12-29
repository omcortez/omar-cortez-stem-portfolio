// Flight Lab sensor model. Distances at this boundary are metres. Classroom fields
// and the solo course use different world units and share the same virtual radio.
const palette={
 white:[239,245,249],red:[236,56,56],yellow:[255,210,47],green:[27,187,116],
 "light blue":[76,210,241],blue:[48,102,224],purple:[170,76,212],black:[19,26,33],Unknown:[0,0,0]
};
const ledHex=rgb=>"#"+rgb.map(v=>clamp(Math.round(v),0,255).toString(16).padStart(2,"0")).join("");
function ledAt(light,t){
 if(!light)return [36,228,190];
 const {rgb,level,mode,speed,start}=light,u=(t-start)/( .2*(11-speed)),v=u%1;
 const amp=mode==="blink"?+(v<.5):mode==="double_blink"?+(v<.16||v>.28&&v<.44):
   mode==="dimming"?.5+.5*cos(TAU*v):mode==="fade_in"?v:mode==="fade_out"?1-v:1;
 return rgb.map((a,i)=>Math.round(level*(mode==="rainbow"?127.5*(1+cos(u*TAU-i*TAU/3)):a*amp)));
}
const unitsOf=s=>s.skills?.3048:1,rad2deg=180/PI;
function groundColor(s,x,y,z){
 if(s.pick)return pickPads.find(g=>pickInside({x,y},g))?.color||"black";
 if(s.card&&distance(s.startPad||s.home,{x,y})<(s.skills?.49:.55)){
   const o=s.startPad||s.home,forward=(x-o.x)*sin(o.yaw||0)+(y-o.y)*cos(o.yaw||0);
   return forward<0&&s.backCard?s.backCard:s.card
 }
 if(s.skills){
   for(const b of soloCubes)if(z>b.h&&Math.max(Math.abs(x-b.x),Math.abs(y-b.y))<=b.b)return b===course.cube?"red":"blue";
   const u=x-SX,v=y-SY;
   if(Math.abs(u-1.75)<1.75&&v>=0&&v<=1)return "green";
   if(distance(course.pad,{x,y})<1.25)return "red";
   return "black";
 }
 const f=s.field;
 for(const o of [s.home,...(f.pads||[]),...(f.target?[f.target]:[])]){
   if(distance(o,{x,y})<o.r)return o===f.target?"yellow":o===s.home?"white":o.color||"light blue";
 }
 for(const [cx,cy,w,d,h] of f.blocks)if(z>h&&Math.abs(x-cx)<=w&&Math.abs(y-cy)<=d)return "blue";
 return "black";
}
// Intersect a ToF beam with the actual frame, not a filled bounding box across the opening.
function beamHit(s,x,y,z){
 if(s.pick)return pickBeam(x,y,z);
 const f=s.field;
 if(Math.abs(x)>=f.w||y<=0||y>=f.d||z<0)return true;
 if(!s.skills){
   for(const [cx,cy,w,d,h] of f.blocks)if(z<=h&&Math.abs(x-cx)<w&&Math.abs(y-cy)<d)return true;
   for(const g of f.gates){
     const [a,b]=soloPos(g,{x,y});
     if(Math.abs(a)>.13)continue;
     if(Math.abs(hypot(b,z-g.z)-g.r)<=.13||z<g.z-g.r*.7&&Math.abs(Math.abs(b)-g.r*.68)<.045)return true;
   }
   for(const o of s.cargo)if(o!==s.load&&o.state!=="delivered"&&Math.abs(z-o.z)<.17&&Math.abs(x-o.x)<.215&&Math.abs(y-o.y)<.215)return true;
   return false
 }
 for(const o of soloCubes){
   const a=Math.abs(x-o.x),b=Math.abs(y-o.y);
   if(a<o.b&&b<o.b&&z<=o.h&&(z>=o.h-.105||z<=.102||a>o.b-.07&&b>o.b-.07))return true;
 }
 const t=course.tube;
 if(z>=t.low&&z<=t.high&&Math.abs(distance(t,{x,y})-t.r)<.018)return true;
 for(const g of poles)if(z<=g.z&&distance(g,{x,y})<.037)return true;
 for(const g of soloGates){
   const [a,b]=soloPos(g,{x,y});
   if(Math.abs(a)>.02)continue;
   if(g.arch){
     const arc=r=>2.5*Math.sqrt(Math.max(0,1-(b/r)**2));
     if(Math.abs(b)<=4.25&&z<=74/12-2.5+arc(4.25)&&(Math.abs(b)>2.5||z>=63/12-2.5+arc(2.5)))return true;
   }else{const r=hypot(b,z-g.z);if(r>=g.r&&r<=g.outer)return true}
 }
 return false;
}
function ranges(s){
 const p=s.p,m=unitsOf(s),dx=sin(p.yaw)/m,dy=cos(p.yaw)/m;
 let front=999,bottom=(p.z-s.restHeight)*m,step=s.skills?.008:.015;
 // The range finder sits at the nose. Distance to the floor comes from the underside.
 const offset=s.pick?.092:s.skills||s.member!=null?.069:.34;
 for(let a=0;a<=1.500001;a+=step){
   if(beamHit(s,p.x+dx*(offset+a),p.y+dy*(offset+a),p.z)){front=Math.round(a*1000)/10;break}
 }
 if(s.skills||s.field.blocks.length||s.field.gates.length||s.cargo.length){
   for(let a=0;a<Math.min(bottom,1.605);a+=step){
     if(beamHit(s,p.x,p.y,p.z-s.restHeight-a/m)){bottom=a;break}
   }
 }
 return [front,bottom>1.6+1e-9?999.99:Math.max(0,Math.round(bottom*1000)/10)]
}
function frameAxes(x,y,yaw){
 return [x*sin(yaw)+y*cos(yaw),y*sin(yaw)-x*cos(yaw)];
}
function readInstruments(s){
 const p=s.p,m=unitsOf(s),origin=s.origin||{...s.home,yaw:s.launchHeading??0},z=(p.z-s.restHeight)*m;
 const [x,y]=frameAxes((p.x-origin.x)*m,(p.y-origin.y)*m,origin.yaw);
 const [vx,vy]=frameAxes(p.vx*m,p.vy*m,p.yaw),[front,height]=ranges(s);
 const yaw=normalize((s.zeroYaw??origin.yaw)-p.yaw)*rad2deg;
 const [ax,ay]=frameAxes((s.ax||0)*m,(s.ay||0)*m,p.yaw);
 const round=(v,n=2)=>Number(v.toFixed(n)),cs=[];
 for(const k of [1,-1]){
   const u=k*.032/m;
   cs.push(!s.active&&height<=4?groundColor(s,p.x+u*sin(p.yaw),p.y+u*cos(p.yaw),p.z):"Unknown")
 }
 // Track barometric elevation separately from optical height over an object.
 const alt=z+.005*sin(.54*s.clock),press=101325-100*alt/9.34;
 const flying=s.airtime??s.time;
 return {t:round(s.clock,3),x:round(x,3),y:round(y,3),z:round(z,3),front,height,
   flow:[round(vx,3),round(vy,3)],vz:round(p.vz*m,3),
   accel:[ax*10,ay*10,(9.81+(s.az||0)*m)*10].map(v=>Math.round(clamp(v,-1568,1568))),
   gyro:[(s.rollRate||0)*rad2deg,(s.pitchRate||0)*rad2deg,-p.turn*rad2deg].map(v=>Math.round(v)),
   angles:[normalize(p.roll+(s.flipRoll||0))*rad2deg,normalize(p.pitch+(s.flipPitch||0))*rad2deg,yaw].map(v=>round(v,1)),
   pressure:round(press),elevation:round(alt,3),temp:round(24+6*(1-Math.exp(-flying/95)),1),
   battery:Math.max(0,100-Math.floor(flying/4.8)),colors:cs,rgb:cs.map(n=>palette[n]),
   stage:s.armed?"armed":s.stage,headless:s.headless,speed:s.speedLevel,trim:s.trim||[0,0],
   time:Math.round(flying*1000),launches:s.launches||0,landings:s.landings||0,hits:s.hits,
   led:ledAt(s.light,s.clock),controller:ledAt(s.ctrlLight,s.clock),load:!!s.load,hook:s.hook,
   sticks:s.sticks||[0,0,0,0],buttons:s.buttons||0};
}
function prepEducation(s,config){
 const m=unitsOf(s);
 s.programMode=true;
 if(s.sensorLesson)s.setTile(config.card,config.backCard);
 else{s.card=config.card||"";s.backCard=config.backCard||""}
 s.origin={...s.p};s.startPad={...s.p};s.zeroYaw=s.p.yaw;
 s.trim=[0,0];s.airtime=0;s.launches=0;s.landings=0;s.cameraMode=config.view;
 if(!s.guide)s.headless=!!config.headless;
 s.setSpeed(config.slow?1:config.fast?3:2);
 if(s.skills)s.setStation(config.station||0);
 s.hoverZ=.80/m+s.restHeight;
 return s;
}
