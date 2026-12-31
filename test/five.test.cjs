'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/five.js');
const {init,next,moves,result,best}=globalThis.five;
function diagram(black=[],white=[],t=1){
  const s=init();s.t=t;
  for(const i of black)s.b[i]='B';
  for(const i of white){assert.equal(s.b[i],'');s.b[i]='w';}
  return s;
}
test('15x15 initial state, turn alternation, JSON, and immutable moves',()=>{
  const a=init(),b=next(a,{from:-1,to:112}),c=next(b,{from:-1,to:224});
  assert.notEqual(a.b,b.b);
  assert.equal(a.b.length,225);
  assert.equal(a.b[112],'');
  assert.equal(b.b[224],'');
  assert.equal(c.b[112],'B');
  assert.equal(c.b[224],'w');
  assert.equal(c.t,1);
  assert.deepEqual(JSON.parse(JSON.stringify(c)),c);
  assert.equal(moves(a).length,225);
  assert.equal(moves(c).length,223);
  assert.deepEqual(moves(c)[0],{from:-1,to:0});
  assert.equal(result(c),null);
  for(const to of [-1,225,'0',1.5,112,224,null,undefined])
    assert.throws(()=>next(c,{from:-1,to}),RangeError);
});
test('all 572 five-cell runs on the board, both sides, with no early wins',()=>{
  let lines=0;
  for(let r=0;r<15;r++)for(let c=0;c<15;c++)
    for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]]){
      if(r+4*dr>=15||c+4*dc<0||c+4*dc>=15)continue;
      lines++;
      const line=Array.from({length:5},(_,i)=>(r+i*dr)*15+c+i*dc);
      for(const side of [1,-1]){
        const s=side===1?diagram(line.slice(0,4)):diagram([],line.slice(0,4),-1);
        assert.equal(result(s),null);
        const z=next(s,{from:-1,to:line[4]});
        assert.deepEqual(result(z),{winner:side,reason:'五子連線',line});
        assert.deepEqual(moves(z),[]);
        assert.equal(best(z,2),null);
        assert.throws(()=>next(z,{to:100}),RangeError);
      }
    }
  assert.equal(lines,572);
});
test('no wrapping across edges; overlines win and return the entire run',()=>{
  for(const fake of [[12,13,14,15,16],[13,29,45,61,77],[15,29,43,57,71]])
    assert.equal(result(diagram(fake)),null);
  const s=diagram([0,1,2,4,5,6]);
  assert.deepEqual(result(next(s,{to:3})).line,[0,1,2,3,4,5,6]);
});
test('freestyle permits double fours and double threes',()=>{
  const fork=diagram([109,110,111,67,82,97]);
  const move=best(fork,2);
  assert.equal(move.to,112);
  assert.equal(result(next(fork,move)),null);
  const three=diagram([111,113,97,127],[0,16,32,96]);
  assert.equal(best(three,1).to,112);
  assert.equal(result(next(three,{to:112})),null);
});
test('board fills with no winner; the final move is still legal',()=>{
  const s=init();
  s.b=s.b.map((_,i)=>(i%15+2*Math.floor(i/15))%4<2?'B':'w');
  s.b[0]='';
  assert.deepEqual(moves(s),[{from:-1,to:0}]);
  assert.equal(best(s,2).to,0);
  const end=next(s,{to:0});
  assert.deepEqual(result(end),{winner:0,reason:'棋盤已滿',line:[]});
  assert.equal(best(end,1),null);
  assert.deepEqual(moves(end),[]);
});
test('all levels block forced replies, spot broken fours and prefer immediate wins',()=>{
  for(const level of [0,1,2]){
    assert.deepEqual(best(init(),level),{from:-1,to:112});
    const edge=diagram([32,66,83,115],[0,1,2,3]);
    assert.equal(best(edge,level).to,4);
    assert.equal(best(diagram([14,28,56,70],[100,118,137],-1),level).to,42);
    const race=diagram([0,1,2,3],[110,111,113,114]);
    assert.equal(best(race,level).to,4);
    race.t=-1;
    assert.equal(best(race,level).to,112);
    assert.equal(best(diagram([65,66,68]),level).to,67);
  }
});
test('deeper levels recognise a live three and do not alter the position',()=>{
  for(const level of [1,2]){
    const s=diagram([0,16,3],[111,112,113]);
    const start=JSON.stringify(s);
    const m=best(s,level);
    assert.ok([110,114].includes(m.to));
    assert.equal(JSON.stringify(s),start);
  }
});
test('full computer game ends with a legal result, never returning occupied squares',()=>{
  let s=init();
  for(let i=0;i<225&&!result(s);i++) {
    const m=best(s,1);
    assert.equal(s.b[m.to],'');
    s=next(s,m);
  }
  assert.ok(result(s));
});
