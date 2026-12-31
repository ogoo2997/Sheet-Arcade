'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
require('../src/east.js');
const {init,moves,next,result,best,check}=globalThis.east;
const board=(t,pieces={})=>{
  const b=Array(90).fill('');
  Object.assign(b,{4:'k',49:'P',85:'K'},pieces);
  return {b,t,h:[]};
};
const dest=(s,i)=>moves(s).filter(m=>m.from===i).map(m=>m.to).sort((a,b)=>a-b);
const play=(s,from,to)=>next(s,{from,to});
function perft(s,d){
  const m=moves(s);
  return d===1?m.length:m.reduce((n,v)=>n+perft(next(s,v),d-1),0);
}
test('90 points, beginning position and complete legal move counts',()=>{
  const s=init();
  assert.equal(s.b.length,90);assert.equal(s.t,1);
  assert.equal(s.b.slice(81).join(''),'RHEAKAEHR');
  assert.deepEqual([1,2,3,4].map(d=>perft(s,d)),[44,1920,79666,3290240]);
  assert.deepEqual(s,init());
});
test('palace limits, flying generals, exposed line and a pinned blocker',()=>{
  assert.deepEqual(dest(board(1),85),[76,84,86]);
  assert.deepEqual(dest(board(1,{84:'A'}),84),[76]);
  assert.deepEqual(dest(board(-1,{3:'a'}),3),[13]);
  assert.equal(check(board(1,{49:''})),true);
  assert.equal(check(board(-1,{49:''})),true);
  assert.deepEqual(dest(board(1,{49:'R'}),49),[13,22,31,40,58,67,76]);
  assert.throws(()=>play(board(1,{49:'R'}),49,48),RangeError);
  assert.throws(()=>play(init(),0,9),RangeError);
});
test('horse leg and elephant eye are independent of the destination',()=>{
  assert.deepEqual(dest(board(1,{82:'H'}),82),[63,65,75]);
  assert.deepEqual(dest(board(1,{82:'H',73:'P'}),82),[75]);
  assert.equal(check(board(1,{66:'h'})),true);
  assert.equal(check(board(1,{66:'h',75:'C'})),false);
  assert.deepEqual(dest(board(1,{83:'E'}),83),[63,67]);
  assert.deepEqual(dest(board(1,{83:'E',75:'P'}),83),[63]);
  assert.deepEqual(dest(board(1,{49:'E',40:'p'}),49),[65,69]);
  assert.deepEqual(dest(board(-1,{40:'e'}),40),[20,24]);
});
test('cannons need exactly one screen for captures and checks',()=>{
  assert.deepEqual(dest(board(1,{45:'C',47:'P',51:'r',52:'p'}),45).filter(n=>n>=45&&n<54),[46]);
  assert.deepEqual(dest(board(1,{45:'C',47:'P',49:'p',51:'r'}),45).filter(n=>n>=45&&n<54),[46,49]);
  assert.deepEqual(dest(board(1,{45:'C',47:'p'}),45).filter(n=>n>=45&&n<54),[46]);
  assert.equal(check(board(1,{49:'c'})),false);
  assert.equal(check(board(1,{49:'c',58:'C'})),true);
  assert.equal(check(board(1,{49:'c',58:'C',67:'E'})),false);
  const exposed=board(1,{49:'c',58:'C',67:'E'});
  assert.ok(!dest(exposed,58).includes(59));
});
test('soldiers go forward only until they cross; both colors move sideways after',()=>{
  assert.deepEqual(dest(board(1),49),[40]);
  assert.deepEqual(dest(board(-1,{40:'p'}),40),[49]);
  assert.deepEqual(dest(board(1,{40:'P'}),40),[31,39,41]);
  assert.deepEqual(dest(board(-1,{49:'p',40:'C'}),49),[48,50,58]);
  assert.deepEqual(dest(board(1,{0:'P'}),0),[1]);
  assert.ok(check(board(1,{76:'p'})));
  assert.ok(check(board(-1,{3:'P'})));
});
test('mate and stalemate both lose in Chinese chess',()=>{
  const stale=board(-1,{12:'R',14:'R'});
  const mate=board(-1,{12:'R',14:'R',22:'R'});
  assert.equal(check(stale),false);assert.equal(check(mate),true);
  assert.deepEqual(result(stale),{winner:1,reason:'困斃'});
  assert.deepEqual(result(mate),{winner:1,reason:'將死'});
  assert.equal(best(stale,2),null);assert.equal(best(mate,0),null);
});
test('unchanged positions draw on the third occurrence, JSON restores the history',()=>{
  let s=init();
  const loop=[[82,65],[1,20],[65,82],[20,1]];
  for(const pair of loop)s=play(s,...pair);
  assert.equal(result(s),null);
  assert.equal(play(s,54,45).h.length,0);
  assert.equal(play(s,64,1).h.length,0);
  s=JSON.parse(JSON.stringify(s));
  for(const pair of loop)s=play(s,...pair);
  assert.deepEqual(result(s),{winner:0,reason:'三次重複局面'});
  assert.equal(best(s,1),null);
});
test('all levels return legal moves without altering a saved position',()=>{
  const s=play(init(),64,67),copy=JSON.stringify(s);
  for(const level of [0,1,2]){
    const m=best(s,level);
    assert.ok(moves(s).some(x=>x.from===m.from&&x.to===m.to));
    const after=next(s,m);
    assert.equal(JSON.stringify(s),copy);
    assert.equal(after.t,1);
    assert.equal(check({...after,t:-1}),false);
  }
});
test('computer converts an immediate winning position',()=>{
  const s=board(1,{12:'R',14:'R',21:'R'});
  for(let level=0;level<=2;level++){
    const m=best(s,level);
    assert.equal(result(next(s,m))?.winner,1);
  }
});
