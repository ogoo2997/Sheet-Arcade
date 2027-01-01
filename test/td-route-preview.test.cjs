const test=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

const source=['path','gems','forge','engine','app','viewport']
  .map(file=>readFileSync(join(__dirname,'..','src','td',file+'.js'),'utf8')).join('\n');
// Use real movement, selection, and preview timing. The headless view only
// replaces DOM work and raster drawing.
const boot=Function('document','window','localStorage',source+`
  const paint=()=>{},formula=()=>{},renderGrid=updateNavigator;
  function reset(map,wave){
    g=fresh(map);g.wave=wave;walk=null;markedLeg=-1;updateNavigator()
  }
  return {TD,Route,reset,get state(){return g},get cursor(){return walk},
    toggleWalk,advanceWalk,updateNavigator,snapshot}
`);
function view(){
  const noop=()=>{};
  const el={addEventListener:noop,getContext:noop,querySelector:noop,children:[],
    setAttribute:noop,style:{setProperty:noop}};
  return boot({documentElement:el,getElementById:()=>el},el,{getItem:()=>null});
}

test('The preview follows each real ground detour and unblocked flight, without simulating a wave',()=>{
  const v=view();
  for(const map of v.Route.order)for(const wave of [0,3]){
    v.reset(map,wave);
    const g=v.state,layout=v.TD.maps[map];
    assert(v.TD.place(g,...layout.path[1]));
    assert.notDeepEqual(g.path,layout.path);
    const before=structuredClone(g);
    v.toggleWalk();
    const path=wave===3?layout.path:g.path;
    assert.deepEqual(v.cursor.path,path);
    const seen=new Set();
    let end=0;
    for(let i=0;i<1600&&v.cursor;i++){
      const {step,leg}=v.cursor;
      assert(step>=end);
      if(!seen.has(leg))assert.deepEqual(path[step],layout.stops[leg]);
      seen.add(leg);end=step;
      v.advanceWalk(1/60)
    }
    assert.equal(end,path.length-1);
    assert.equal(v.cursor,null);
    assert.equal(seen.size,layout.stops.length-1);
    assert.deepEqual(g,before);
    v.toggleWalk();v.advanceWalk(.1);v.toggleWalk();
    assert.equal(v.cursor,null);
    assert.deepEqual(g,before)
  }
});

test('A shared cell has no ambiguous arrow, and resolves to the actual direction on each highlighted leg',()=>{
  const {TD,Route}=view();
  for(const [map,x,y,expected] of [[4,14,19,[[2,180],[5,-90]]],[4,22,11,[[1,90],[6,0]]],[3,18,15,[[0,0],[7,90]]]]){
    const path=TD.maps[map].path,legs=Route.segments(map,path);
    const cell=m=>m.x===x&&m.y===y;
    assert.equal(Route.guides(path).find(cell),undefined);
    for(const [leg,angle] of expected){
      assert.equal(Route.guides(legs[leg],new Set([y*TD.W+x])).find(cell)?.angle,angle)
    }
  }
});
