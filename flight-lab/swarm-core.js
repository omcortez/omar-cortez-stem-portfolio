// Shared launch coordinates, in cm from the stage center, positive X forward and Y left.
// Flight uses metres with +x east and +y north. Each drone keeps a separate odometry origin.
const SWARM_FIELD=5;
const swarmField={name:"Swarm Lab",type:"swarm",indoor:true,w:6,d:8,h:5,gates:[],blocks:[]};
function swarmLayout(n,shape="line"){
 return Array.from({length:n},(_,i)=>{
   const t=i-(n-1)/2;
   if(shape==="ring"){
     const angle=TAU*i/n,r=Math.min(240,Math.max(110,n*21));
     return [Math.round(r*cos(angle)),Math.round(-r*sin(angle))];
   }
   if(shape==="vee")return [Math.round((n-1)*33-Math.abs(t)*130),Math.round(-t*100)];
   if(shape==="grid"){
     const cols=Math.ceil(n/2),row=i>=cols?1:0,count=row?n-cols:cols;
     return [row?-90:90,Math.round(((count-1)/2-i%cols)*150)]
   }
   return [0,Math.round(-t*Math.min(160,900/(n-1)))];
 });
}
function swarmProblem(pads){
 if(!Array.isArray(pads)||pads.length<2||pads.length>10)return "Choose 2 to 10 drones.";
 for(const [i,p] of pads.entries()){
   if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite)||Math.abs(p[0])>300||Math.abs(p[1])>500)
     return "Drone "+i+" needs X from −300 to 300 and Y from −500 to 500 cm.";
   for(let j=0;j<i;j++)if(hypot(p[0]-pads[j][0],p[1]-pads[j][1])<61)
     return "Move drones "+j+" and "+i+" at least 61 cm apart.";
 }
 return "";
}
function setSwarmPad(s,[x,y]){
 const east=-y/100,north=4+x/100;
 Object.assign(s.p,{x:east,y:north,z:s.restHeight,yaw:0});
 s.home={x:east,y:north,r:.245};s.startPad={...s.p};s.origin={...s.p};s.zeroYaw=0;
}
function swarmMember(pad,i){
 const s=new Flight(0,"free");
 s.field=swarmField;s.index=SWARM_FIELD;s.member=i;s.wallRadius=.12;s.restHeight=.04;
 setSwarmPad(s,pad);
 s.light={rgb:[255,255,255],level:1,mode:"solid",speed:5,start:0};
 return s;
}
function swarmStage(pads){
 const root=new Flight(0,"free");
 root.index=SWARM_FIELD;root.field=swarmField;root.swarm=true;
 root.pads=pads.map(p=>[...p]);
 root.fleet=pads.map((p,i)=>prepEducation(swarmMember(p,i),{}));
 return root;
}
