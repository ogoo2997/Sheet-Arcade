const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const source=['path','gems','forge','engine'].map(file=>
  readFileSync(join(__dirname,'..','src','td',file+'.js'),'utf8')).join('\n');
const {Route,TD,Forge}=Function(source+'\nreturn {Route,TD,Forge}')();
const {W,H,maps}=Route;
const id=([x,y])=>y*W+x;
const span=([x,y],[a,b])=>Math.abs(x-a)+Math.abs(y-b);
const blocked=g=>new Set([...g.towers,...g.draft,...g.rocks].map(({x,y})=>id([x,y])));

// Independent forward flood fill, with no knowledge of the game's tie breaker.
function distance(start,target,occupied){
  const seen=new Set(occupied);
  let wave=[start];
  seen.add(id(start));
  for(let steps=0;wave.length;steps++){
    const next=[];
    for(const [x,y] of wave){
      if(x===target[0]&&y===target[1])return steps;
      for(const [a,b] of [[x,y-1],[x-1,y],[x,y+1],[x+1,y]]){
        if(a<0||b<0||a>=W||b>=H||seen.has(b*W+a))continue;
        seen.add(b*W+a);next.push([a,b]);
      }
    }
    wave=next;
  }
  return Infinity;
}
function audit(g){
  const original=structuredClone(g),report=Route.inspect(g),taken=blocked(g);
  assert.deepEqual(g,original);
  assert.equal(report.valid,true);
  assert.equal(report.blocked,taken.size);
  const {stops,path:air}=maps[g.map];
  assert.equal(report.open+taken.size+stops.length,W*H);
  assert.equal(report.unique,new Set(g.path.map(id)).size);
  assert.equal(report.revisited,g.path.length-report.unique);
  let groundIndex=0,airIndex=0;
  assert.equal(report.legs.length,stops.length-1);
  for(let to=1;to<stops.length;to++){
    const from=to-1;
    const ground=distance(stops[from],stops[to],taken);
    const flight=span(stops[from],stops[to]);
    assert.deepEqual(report.legs[from],{from,to,ground,air:flight});
    groundIndex+=ground;airIndex+=flight;
    assert.deepEqual(g.path[groundIndex],stops[to]);
    assert.deepEqual(air[airIndex],stops[to]);
  }
  assert.equal(groundIndex,g.path.length-1);
  assert.equal(airIndex,air.length-1);
  assert.equal(report.ground,groundIndex);assert.equal(report.air,airIndex);
  for(const [i,p] of g.path.entries()){
    assert(!taken.has(id(p)));
    if(i)assert.equal(span(p,g.path[i-1]),1);
  }
  return report;
}
test('All five 37 × 31 routes report steps separately from distinct and revisited cells',()=>{
  assert.deepEqual([W,H,maps.length],[37,31,5]);
  for(const [map,expected] of [[0,[116,114,3,1139]],[1,[120,118,3,1139]],[2,[148,145,4,1138]],[3,[127,124,4,1138]],[4,[120,119,2,1138]]]){
    const d=audit(TD.create(map));
    assert.deepEqual([d.ground,d.unique,d.revisited,d.open],expected);
    assert.equal(d.ground,d.air);
  }
});
test('R04 crosses at the centre, keeps all seven checkpoints and reroutes both traversals',()=>{
  assert.deepEqual(Route.order,[4,3,0,1,2]);
  assert.deepEqual(Route.order.map(i=>maps[i].code),['D05','R04','N01','C02','S03']);
  const g=TD.create(3),m=maps[g.map];
  assert.equal(m.stops.length,9);
  assert.deepEqual(audit(g).legs.map(s=>s.ground),[24,8,15,16,21,12,12,19]);
  const middle=([x,y])=>x===18&&y===15;
  assert.equal(g.path.filter(middle).length,2);
  assert(TD.place(g,18,15));
  assert.equal(g.path.filter(middle).length,0);
  assert.equal(audit(g).ground,131);
  assert.deepEqual(audit(g).legs.map(s=>s.air),[24,8,15,16,21,12,12,19]);
  assert(TD.undo(g));
  assert.deepEqual(g.path,m.path);
});
test('A forced early exit crossing and repeated checkpoints do not skip route legs or leak early',()=>{
  const g=TD.create(0);
  // This barrier forces the first leg through a future checkpoint and the
  // exit. It also requires previously traversed cells on later legs.
  for(let x=1;x<W-1;x++)g.rocks.push({x,y:19});
  for(let y=0;y<19;y++)g.rocks.push({x:18,y});
  g.path=Route.find(g);
  const info=audit(g),exit=maps[0].stops.at(-1);
  const firstExit=g.path.findIndex(p=>id(p)===id(exit));
  assert(firstExit>0&&firstExit<info.legs[0].ground);
  assert(info.revisited>100);
  assert.deepEqual(Route.segments(0,g.path).map(seg=>seg.length-1),[56,26,19,36,90,48,17]);
  g.phase='ready';assert(TD.start(g));
  let ticks=0;
  while(!g.leaks&&ticks<6000){TD.step(g,1/60);ticks++}
  assert.equal(g.leaks,1);
  assert(Math.abs(ticks/60-info.ground/TD.units[0].speed)<1/60+1e-6);
});
test('Seeded mixtures of towers, draft gems and rocks use shortest valid legs on every map',()=>{
  for(let map=0;map<maps.length;map++){
    const g=TD.create(map),empty=structuredClone(maps[map].path);
    let seed=2197+map;
    const rand=limit=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%limit};
    let count=0;
    for(let n=0;n<600&&count<280;n++){
      const x=rand(W),y=rand(H);
      const path=Route.find(g,x,y);
      if(!path)continue;
      const list=count<5?g.draft:count%9?g.rocks:g.towers;
      list.push({x,y});count++;g.path=path;
      if(count===5||count%35===0)audit(g);
    }
    assert.equal(count,280);
    assert.deepEqual(maps[map].path,empty);
    assert(audit(g).ground>empty.length-1);
  }
});
test('Each two-slate fusion preserves both blockers, the exact path and its detour after reload',()=>{
  assert(Forge.fusions.length);
  for(let map=0;map<maps.length;map++)for(const recipe of Forge.fusions.concat(Forge.legacyFusions))for(const anchor of [0,1]){
    const g=TD.create(map);
    g.rocks=recipe.needs.map((slab,i)=>{
      const [x,y]=maps[map].path[i+1];
      return {x,y,slab,rank:Forge.slabs[slab].modern?1:i+1,kills:i+2};
    });
    g.path=Route.find(g);
    const before=audit(g),path=structuredClone(g.path);
    assert(before.ground>before.air);
    const main=g.rocks[anchor],other=g.rocks[1-anchor];
    const option=Forge.fusionOptions(g,main).find(o=>o.parts[1]===other);
    assert(option);assert(Forge.fuse(g,main,option));
    assert.equal(main.slab,recipe.slab);assert.equal(other.slab,undefined);
    assert.deepEqual(g.path,path);assert.deepEqual(Route.inspect(g),before);
    const reloaded=JSON.parse(JSON.stringify(g));
    Forge.init(reloaded);
    assert.deepEqual(audit(reloaded),before);
    for(const {x,y} of g.rocks)assert.equal(Route.find(g,x,y),null);
  }
});
test('Disconnected, reserved, overlapping, stale and out-of-bounds coordinates fail inspection',()=>{
  for(let map=0;map<maps.length;map++){
    const g=TD.create(map);
    const [x,y]=maps[map].stops[0];
    const taken=maps[map].path[1];
    for(const rocks of [[{x,y}],[{x:W,y:0}],[{x:1.5,y:3}],[{x:1,y:1},{x:1,y:1}],
      [[x+1,y],[x-1,y],[x,y+1],[x,y-1]].filter(([a,b])=>a>=0&&a<W&&b>=0&&b<H).map(([x,y])=>({x,y}))]){
      const invalid={...g,rocks};
      assert.equal(Route.find(invalid),null);
      assert.equal(Route.inspect(invalid).valid,false);
    }
    g.rocks.push({x:taken[0],y:taken[1]});
    assert.equal(Route.inspect(g).valid,false);
    g.path=Route.find(g);
    assert(audit(g).ground>maps[map].path.length-1);
    g.phase='ready';g.wave=3;
    assert(TD.start(g));
    for(let i=0;i<16;i++)TD.step(g,1/60);
    const e=g.enemies[0];
    assert(e.air);assert(Math.hypot(e.x-taken[0],e.y-taken[1])<.01);
  }
});
