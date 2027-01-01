const Route=(()=>{
 const W=37,H=31,N=W*H;
 // Sheet IDs in saved workbooks stay stable even when the picker is reordered.
 const order=[4,3,0,1,2];
 const maps=[
  {name:'北區物流中心',code:'N01',stops:[[0,14],[28,14],[28,24],[9,24],[9,6],[19,6],[19,20],[36,20]]},
  {name:'中區轉運站',code:'C02',stops:[[18,0],[18,24],[5,24],[5,8],[31,8],[31,19],[12,19],[12,30]]},
  {name:'南區保稅倉',code:'S03',stops:[[0,20],[30,20],[30,5],[12,5],[12,26],[24,26],[24,11],[6,11],[6,30]]},
  {name:'環線轉運區',code:'R04',stops:[[0,15],[24,15],[24,7],[9,7],[9,23],[30,23],[30,11],[18,11],[18,30]]},
  // Two crossings frame an open centre. Keep all older sheets on their original indices.
  {name:'雙環集散站',code:'D05',stops:[[0,4],[22,4],[22,19],[5,19],[5,26],[14,26],[14,11],[30,11],[30,30]]}
 ];
 const key=(x,y)=>y*W+x;
 const inside=(x,y)=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x<W&&y<H;
 const adjacency=Array.from({length:N},(_,i)=>{
  const x=i%W,y=Math.floor(i/W),nb=[];
  if(x<W-1)nb.push(i+1);
  if(y<H-1)nb.push(i+W);
  if(x>0)nb.push(i-1);
  if(y>0)nb.push(i-W);
  return nb
 });
 const free=new Uint8Array(N),queue=new Int16Array(N),cost=new Int16Array(N);
 function find(g,x,y){
  if(!Number.isInteger(g?.map)||!maps[g.map])return null;
  const points=maps[g.map].stops;
  free.fill(1);
  // Validate coordinates before flattening. Otherwise (W, y) aliases (0, y+1).
  for(const list of [g.towers,g.draft,g.rocks]){
   if(!Array.isArray(list))return null;
   for(const t of list){
    if(!t||!inside(t.x,t.y)||!free[key(t.x,t.y)])return null;
    free[key(t.x,t.y)]=0
   }
  }
  if(x!==undefined||y!==undefined){
   if(!inside(x,y)||!free[key(x,y)])return null;
   free[key(x,y)]=0;
  }
  const ids=points.map(p=>key(p[0],p[1]));
  if(ids.some(i=>!free[i]))return null;
  const path=[points[0].slice()];
  let heading=1;
  for(let a=1;a<ids.length;a++){
   const goal=ids[a];let pos=ids[a-1],head=0,tail=1;
   cost.fill(-1);cost[goal]=0;queue[0]=goal;
   while(head<tail&&cost[pos]<0){
    const cur=queue[head++];
    for(const i of adjacency[cur])if(free[i]&&cost[i]<0){cost[i]=cost[cur]+1;queue[tail++]=i}
   }
   if(cost[pos]<0)return null;
   while(pos!==goal){
    let next=-1;
    for(const i of adjacency[pos])if(cost[i]===cost[pos]-1){
     if(next<0)next=i;
     if(i-pos===heading){next=i;break}
    }
    heading=next-pos;pos=next;path.push([pos%W,Math.floor(pos/W)]);
   }
  }
  return path
 }
 maps.forEach((m,map)=>{m.path=find({map,towers:[],rocks:[],draft:[]})});
 // Only the next stop advances the route. A detour can cross a later stop
 // (including the exit) before that stop is due, or retrace an earlier leg.
 function segments(map,path){
  const stops=maps[map].stops,result=[];
  let start=0;
  for(let j=1;j<stops.length;j++){
   const [x,y]=stops[j];
   let end=start+1;
   while(end<path.length&&(path[end][0]!==x||path[end][1]!==y))end++;
   if(end>=path.length)return [];
   result.push(path.slice(start,end+1));start=end
  }
  return start===path.length-1?result:[]
 }
 // Arrows belong to a traversal, not just a cell. Leave crossings clear,
 // then mark both sides. A single selected leg resolves the ambiguity.
 function guides(path,force=new Set()){
  if(path.length<3)return [];
  const counts=new Uint16Array(N),ids=path.map(([x,y])=>key(x,y));
  for(const id of ids)counts[id]++;
  const arrows=[];
  let last=-10;
  for(let i=1;i<path.length-1;i++){
   if(counts[ids[i]]>1)continue;
   const [x,y]=path[i],[a,b]=path[i+1],turn=ids[i+1]-ids[i]!==ids[i]-ids[i-1];
   const boundary=force.has(ids[i])||i===1||i===path.length-2||counts[ids[i+1]]>1||counts[ids[i-1]]>1;
   if(!turn&&!boundary&&(i-last<4||i+3>=path.length||counts[ids[i+2]]>1))continue;
   if(i===last+1&&!turn&&!force.has(ids[i])&&ids[i+1]-ids[i]===ids[i]-ids[i-1])continue;
   arrows.push({x,y,angle:a>x?0:a<x?180:b>y?90:-90,index:i});
   last=i
  }
  return arrows
 }
 function inspect(g){
  const report={valid:false,ground:0,air:0,unique:0,revisited:0,blocked:0,open:0,legs:[]};
  const m=maps[g?.map];
  if(!m||!Number.isInteger(g.map))return report;
  const occupied=new Set();
  for(const list of [g.towers,g.draft,g.rocks]){
   if(!Array.isArray(list))return report;
   for(const t of list)if(t&&inside(t.x,t.y))occupied.add(key(t.x,t.y))
  }
  report.blocked=occupied.size;
  for(const [x,y] of m.stops)occupied.add(key(x,y));
  report.open=N-occupied.size;
  report.air=m.path.length-1;
  const path=find(g);
  if(!path)return report;
  const ground=segments(g.map,path),air=segments(g.map,m.path);
  if(!ground.length||ground.length!==air.length)return report;
  report.ground=path.length-1;
  report.unique=new Set(path.map(([x,y])=>key(x,y))).size;
  report.revisited=path.length-report.unique;
  report.legs=ground.map((leg,i)=>({from:i,to:i+1,ground:leg.length-1,air:air[i].length-1}));
  // A saved route, if present, must agree with the one currently traversable.
  report.valid=g.path===undefined||(Array.isArray(g.path)&&g.path.length===path.length&&
   path.every(([x,y],i)=>g.path[i]?.[0]===x&&g.path[i]?.[1]===y));
  return report
 }
 return {W,H,maps,order,find,segments,guides,inspect}
})();
