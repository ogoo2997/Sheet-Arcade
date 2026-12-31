const Route=(()=>{
 const W=37,H=31,N=W*H;
 const maps=[
  {name:'北區物流中心',stops:[[0,14],[28,14],[28,24],[9,24],[9,6],[19,6],[19,20],[36,20]]},
  {name:'中區轉運站',stops:[[18,0],[18,24],[5,24],[5,8],[31,8],[31,19],[12,19],[12,30]]},
  {name:'南區保稅倉',stops:[[0,20],[30,20],[30,5],[12,5],[12,26],[24,26],[24,11],[6,11],[6,30]]}
 ];
 const key=(x,y)=>y*W+x;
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
  const points=maps[g.map].stops;
  free.fill(1);
  for(const list of [g.towers,g.draft,g.rocks])for(const t of list)free[key(t.x,t.y)]=0;
  if(x!==undefined||y!==undefined){
   if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=W||y<0||y>=H||!free[key(x,y)])return null;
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
 return {W,H,maps,find}
})();
