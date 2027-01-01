const assert=require('node:assert/strict');
const test=require('node:test');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');

const source=['path','gems','forge','engine','atlas']
  .map(file=>readFileSync(join(__dirname,'..','src','td',file+'.js'),'utf8')).join('\n');
const {TD,Route,diagram}=Function(source+'\n'+[
  'const word=(a,b)=>b,coord=(x,y)=>x+","+y,key=(x,y)=>y*TD.W+x,waveView=()=>1;',
  'const btn=(id,icon,label)=>"<button data-action="+id+">"+label+"</button>";',
  'let g,routeLayer;',
  'return {TD,Route,diagram:(state,layer)=>{g=state;routeLayer=layer;return routePage()}}'
].join('\n'))();

function check(g,layer){
  const map=TD.maps[g.map],html=diagram(g,layer);
  const pattern=/class="routeArrow (air|ground)" transform="translate\((\d+) (\d+)\) rotate\((-?\d+)\)"/g;
  const arrows=[...html.matchAll(pattern)].map(([,kind,x,y,a])=>({kind,x:(x-6)/12,y:(y-6)/12,angle:Number(a)}));
  assert(arrows.length>0);
  assert.equal((html.match(/<polyline /g)||[]).length,layer==='both'?2:1);
  assert.deepEqual([...html.matchAll(/data-action=lab:leg:(\d+)/g)].map(m=>+m[1]),map.stops.slice(1).map((_,i)=>i));
  const occupied=[];
  for(const {kind,x,y,angle} of arrows){
    if(layer!=='both')assert.equal(kind,layer);
    assert(!map.stops.some(([a,b])=>Math.abs(a-x)<=1&&Math.abs(b-y)<=1));
    assert(!occupied.some(([a,b])=>Math.abs(a-x)+Math.abs(b-y)<=1));
    occupied.push([x,y]);
    const path=kind==='air'?map.path:g.path;
    const matches=path.flatMap(([a,b],i)=>x===a&&y===b?[i]:[]);
    assert.equal(matches.length,1);
    const [u,v]=path[matches[0]+1];
    assert.equal(angle,u>x?0:u<x?180:v>y?90:-90);
  }
  return arrows;
}

test('Each empty map has clear direction marks on every leg, with no duplicated overlay arrows',()=>{
  for(let i=0;i<TD.maps.length;i++){
    const g=TD.create(i);
    const ground=check(g,'ground');
    assert.deepEqual(check(g,'both'),ground);
    assert.equal(check(g,'air').length,ground.length);
    for(const leg of Route.segments(i,g.path)){
      assert(ground.some(({x,y})=>leg.some(([a,b])=>x===a&&y===b)),TD.maps[i].code);
    }
  }
});

test('Rerouting the ground path leaves flight arrows unchanged and both layers readable',()=>{
  for(let i=0;i<TD.maps.length;i++){
    const g=TD.create(i),flight=check(g,'air');
    const {x,y}=flight[1];
    assert(TD.place(g,x,y));
    assert.deepEqual(check(g,'air'),flight);
    assert(!check(g,'ground').some(a=>a.x===x&&a.y===y));
    check(g,'both');
  }
});
