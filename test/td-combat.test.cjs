const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const path=require('node:path');
const TD=new Function(['path.js','gems.js','engine.js'].map(f=>fs.readFileSync(path.join(__dirname,'..','src','td',f),'utf8')).join('\n')+'\nreturn TD;')();
const stone=(type,x=6,y=13,level=1)=>({x,y,type,level,target:0,kills:0,cooldown:0});
const clone=o=>JSON.parse(JSON.stringify(o));
test('All six grades keep slowdown and armor-point cuts in bounds',()=>{
 for(let type=0;type<TD.types.length;type++)for(let level=1;level<=6;level++){
  const stats=TD.stats(type,level);
  assert(Number.isInteger(stats.armorCut)&&stats.armorCut>=0&&stats.armorCut<=8);
  assert(stats.slow>=0&&stats.slow<1);
 }
 assert.equal(TD.stats(14,6).armorCut,0);
 assert.equal(TD.stats(20,6).armorCut,4);
 assert.equal(TD.stats(20,6,true).armorCut,6);
});
function advance(g,emit){
  let frames=0;
  while(g.phase==='running'&&frames++<30000)TD.step(g,1/60,emit);
  assert.notEqual(g.phase,'running');
}
test('No placements on any difficulty or map, no auto start, no repeated payout',()=>{
 for(let map=0;map<TD.maps.length;map++)for(let difficulty=0;difficulty<3;difficulty++){
  const g=TD.create(map,difficulty,101);
  assert.equal(g.phase,'build');assert.equal(g.wave,0);assert.equal(g.cash,0);
  assert.deepEqual([...g.towers,...g.rocks,...g.draft],[]);assert.equal(TD.start(g),false);
  for(const [x,y] of [[6,3],[4,4],[3,2],[7,6],[8,8]])assert(TD.place(g,x,y));
  assert.equal(g.phase,'pick');assert(!TD.start(g));assert(TD.keep(g,g.draft[0]));
  assert.equal(g.towers.length,1);assert.equal(g.rocks.length,4);
  assert(TD.start(g));assert(!TD.start(g));advance(g);
  assert.equal(g.roundKills+g.roundLeaks,8);assert.equal(g.wave,1);
  assert.equal(g.phase,'build');assert(!TD.start(g));
  const before=clone(g);advance(g);assert.deepEqual(g,before);
 }
});
test('On every expanded map, the first unblocked regular delivery takes 27–43 seconds at 1×',()=>{
 assert.equal(TD.maps.length,5);
 for(let map=0;map<TD.maps.length;map++){
  const g=TD.create(map,1,101);
  assert.equal(g.path.length-1,[116,120,148,127,120][map]);
  g.phase='ready';assert(TD.start(g));
  let ticks=0;
  while(!g.leaks&&ticks<44*60){TD.step(g,1/60);ticks++}
  assert.equal(g.leaks,1);
  assert(ticks/60>27&&ticks/60<43);
  assert(Math.abs(ticks/60-(g.path.length-1)/TD.units[0].speed)<=1/60+1e-9);
  assert.equal(g.towers.length+g.draft.length+g.rocks.length,0);
 }
});
test('All eight opening gems and thirteen hybrids work alone, stable stats and economy',()=>{
 assert.equal(TD.types.length,21);
 for(let i=0;i<TD.types.length;i++){
  for(let l=1;l<6;l++){
   const a=TD.stats(i,l),b=TD.stats(i,l+1);
   assert(b.damage>a.damage&&b.range>=a.range&&a.delay>0);
  }
  for(const [map,x,y] of [[0,6,13],[1,17,6],[2,7,19],[3,6,14]]){
   const g=TD.create(map,1,3),air=i===4||i===11;
   g.towers=[stone(i,x,y,air?3:1)];g.phase='ready';g.wave=air?3:0;
   const {count,totalBounty,bonus}=TD.intel(g);
   assert(TD.start(g));
   const events=[];advance(g,e=>events.push(e));
   assert.equal(g.kills,count);assert.equal(g.towers[0].kills,count);
   assert.equal(g.leaks,0);assert.equal(g.cash,totalBounty+bonus);
   assert.equal(events.filter(e=>e.kind==='kill').length,count);
   assert(events.some(e=>e.kind==='shot'&&e.type===i));
  }
 }
});
test('Ground units follow recalculated path while airborne units ignore obstacles',()=>{
 for(const airborne of [false,true]){
  const g=TD.create(0,1,20);
  for(const [x,y] of [[1,14],[4,4],[6,2],[2,3],[8,3]])assert(TD.place(g,x,y));
  assert(TD.keep(g,g.draft[4]));
  assert.notDeepEqual(g.path,TD.maps[0].path);
  g.wave=airborne?3:0;assert(TD.start(g));
  for(let t=0;t<16;t++)TD.step(g,1/60);
  const e=g.enemies[0];assert(e);
  assert.equal(e.air,airborne);
  if(airborne){assert.equal(e.y,14);assert(Math.abs(e.x-1)<1e-6)}
  else {assert(Math.abs(e.x)<1e-6);assert(Math.abs(e.y-14)>.98)}
 }
});
test('Poison, frost, armor reduction, multishot, haste and kill ownership survive saves',()=>{
 const g=TD.create(0,1,80);g.wave=16;g.phase='ready';
 g.towers=[stone(7,5,12),stone(12,6,12),stone(2,4,13),stone(1,6,13),stone(17,7,13),stone(3,5,15)];
 assert(TD.start(g));
 assert.equal(g.towers[2].haste,TD.stats(7).aura);
 assert.equal(TD.effective(g,g.towers[2]).powerBuff,.3);
 assert.equal(g.towers[1].haste,TD.stats(7).aura);
 let poisoned=false,slowed=false,shredded=false,multi=false,shots=0;
 const observe=e=>{
   if(e.kind==='shot'&&e.type===3){
     assert(e.x===5&&e.y===15);
     if(++shots>1)multi=true;
   }
 };
 for(let i=0;i<380;i++){
  shots=0;TD.step(g,1/60,observe);
  poisoned ||= g.enemies.some(e=>e.venom>0);
  slowed ||= g.enemies.some(e=>e.slow>0);
   shredded ||= g.enemies.some(e=>e.armorCut===5);
 }
 assert(poisoned&&slowed&&shredded&&multi);
 const state=clone(g),a=[],b=[];advance(g,e=>a.push(e));advance(state,e=>b.push(e));
 assert.deepEqual(a,b);assert.deepEqual(g,state);
 assert.equal(g.kills,g.towers.reduce((s,t)=>s+t.kills,0));
});
test('Campaign, boss forecasts, endless and loss states',()=>{
 const g=TD.create(0,2,42);
 // A deliberately overpowered, fixed test fixture isolates settlement from
 // random draft effects. All real strategies are exercised by playtest.cjs.
 for(let i=0;i<16;i++){
   if(i===8)continue;
   g.towers.push(stone(i,i+1,13,5));
   g.towers.push(stone((i%8)+8,i+1,15,5));
 }
 for(let w=1;w<=32;w++){
   g.phase='ready';assert(TD.start(g));assert.equal(g.wave,w);
   const preview=TD.preview(g,w);
   assert.equal(preview.reduce((s,c)=>s+c.count,0),g.total);
   assert.equal(preview.some(p=>p.type===4),w%5===0);
   assert.equal(g.endless,w>20);advance(g);
   assert.equal(g.phase,w===20?'win':'build');
   assert.equal(g.lives,g.maxLives);
 }
 const lose=TD.create(0,2,42);lose.phase='ready';lose.wave=4;
 assert(TD.start(lose));advance(lose);
 assert.equal(lose.phase,'lost');assert.equal(lose.lives,0);assert.equal(lose.bonus,0);
 assert(!TD.start(lose));
});
