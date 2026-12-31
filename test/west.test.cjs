'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/west.js');
const {init,moves,check,next,result,best}=globalThis.west;
const sq=q=>(8-Number(q[1]))*8+q.charCodeAt(0)-97;
function read(fen){
  const [board,turn,rights='',ep='-',count='0']=fen.split(' ');
  const b=[...board].flatMap(c=>c==='/'?[]:Number(c)?Array(+c).fill(''):[c]);
  assert.equal(b.length,64);
  return {b,t:turn==='w'?1:-1,castle:['K','Q','k','q'].reduce((v,x,i)=>v+(rights.includes(x)?1<<i:0),0),ep:ep==='-'?-1:sq(ep),half:+count,rep:[]};
}
function get(s,a){return moves(s).find(m=>m.from===sq(a)&&m.to===sq(a.slice(2))&&(!a[4]||m.promo===a[4]))}
function play(s,...line){return line.reduce((st,a)=>{const m=get(st,a);assert(m,'illegal '+a);return next(st,m)},s)}
function count(s,depth){
  const m=moves(s);
  if(depth===1)return m.length;
  return m.reduce((n,x)=>n+count(next(s,x),depth-1),0);
}
test('initial perft, pure state and plain JSON',()=>{
  const s=init(),before=JSON.stringify(s);
  assert.equal(s.t,1);
  assert.deepEqual(s.b.slice(56),[...'RNBQKBNR']);
  assert.equal(moves(s).length,20);
  assert.equal(count(s,2),400);
  assert.equal(count(s,3),8902);
  assert.equal(count(s,4),197281);
  assert.throws(()=>next(s,{from:sq('e2'),to:sq('e5')}),RangeError);
  assert.equal(JSON.stringify(s),before);
  const st=play(s,'e2e4','h7h5','e4e5','f7f5');
  assert.deepEqual(JSON.parse(JSON.stringify(st)),st);
});
test('perft covers castling, promotions, checks, pins and captures',()=>{
  for(const [fen,expected] of [
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -',[48,2039,97862]],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -',[14,191,2812,43238]],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq -',[6,264,9467]],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ -',[44,1486,62379]]
  ]){
    const s=read(fen);
    assert.deepEqual(expected.map((_,i)=>count(s,i+1)),expected);
  }
});
test('castling transfers the rook and consumes permanent rights',()=>{
  const s=read('r3k2r/8/8/8/8/8/8/R3K2R w KQkq -');
  assert.equal(get(s,'e1g1').castle,'K');
  assert.equal(get(s,'e1c1').castle,'Q');
  const t=play(s,'e1g1','e8c8');
  assert.equal(t.castle,0);
  assert.equal(t.b[sq('d8')],'r');assert.equal(t.b[sq('f1')],'R');
  assert.equal(t.b[sq('a8')],'');assert.equal(t.b[sq('h1')],'');
  assert.equal(play(s,'a1a8').castle,5);
  assert.equal(play(s,'a1a2','a8a7','a2a1','a7a8').castle,5);
  assert.equal(play(s,'e1e2','e8e7','e2e1','e7e8').castle,0);
  for(const x of ['k3r3','k4r2','k5r1']){
    assert(!get(read(x+'/8/8/8/8/8/8/4K2R w K -'),'e1g1'));
  }
});
test('en passant expires and cannot expose a king',()=>{
  const s=play(init(),'e2e4','h7h5','e4e5','f7f5');
  assert.equal(s.ep,sq('f6'));
  const m=get(s,'e5f6');assert.equal(m.ep,true);assert.equal(m.capture,'p');
  const t=next(s,m);assert.equal(t.b[sq('f5')],'');assert.equal(t.b[sq('f6')],'P');
  assert(!get(play(s,'d2d3','b7b6'),'e5f6'));
  const pin=read('k7/8/8/r4pPK/8/8/8/8 w - f6');
  assert(!get(pin,'g5f6'));
});
test('promotion options include every underpromotion and default to a queen',()=>{
  const s=read('7k/P7/8/8/8/8/8/7K w - -');
  assert.deepEqual(moves(s).filter(m=>m.promo).map(m=>m.promo),[...'QRBN']);
  assert.equal(play(s,'a7a8N').b[0],'N');
  assert.equal(next(s,{from:8,to:0}).b[0],'Q');
  const t=read('7k/8/8/8/8/8/1p6/R6K b - -');
  assert.equal(play(t,'b2a1B').b[56],'b');
});
test('checkmate, stalemate and dead positions',()=>{
  const mate=play(init(),'f2f3','e7e5','g2g4','d8h4');
  assert(check(mate));assert.equal(result(mate).winner,-1);assert.equal(best(mate,0),null);
  const pat=read('k7/8/1QK5/8/8/8/8/8 b - -');
  assert(!check(pat));assert.equal(result(pat).winner,0);
  for(const row of ['7K','2B4K','2N4K','2B1b2K']){
    assert.equal(result(read('k7/8/8/8/8/8/8/'+row+' w - -')).winner,0);
  }
  for(const row of ['2BN3K','2NN3K','2Bb3K','2R4K']){
    assert.equal(result(read('k7/8/8/8/8/8/8/'+row+' w - -')),null);
  }
});
test('automatic draws, effective en passant and irreversible moves',()=>{
  const cycle=['b1a3','b8a6','a3b1','a6b8'];
  const t=play(init(),...cycle);assert.equal(result(t),null);
  assert.equal(result(play(t,...cycle)).winner,0);
  assert.equal(play(t,'e2e3').rep.length,0);
  const ep=read('1n5k/8/8/4Pp2/8/8/8/1N5K w - f6');
  assert.equal(result(play(ep,...cycle,...cycle)),null);
  const pin=read('1n5k/8/8/r4pPK/8/8/8/1N6 w - f6');
  assert.equal(result(play(pin,...cycle,...cycle)).winner,0);
  const n=read('k7/8/8/8/8/8/2P5/1N5K w - - 99');
  assert.equal(result(play(n,'b1a3')).winner,0);
  assert.equal(result(play(n,'c2c3')),null);
  const win=read('k7/8/1QK5/8/8/8/8/8 w - - 99');
  assert.equal(result(play(win,'b6b7')).winner,1);
});
test('all computer levels return legal moves, finish immediate mates, and leave input untouched',()=>{
  const mate=play(init(),'f2f3','e7e5','g2g4');
  const s=play(init(),'d2d4','e7e6','b1c3');
  const original=JSON.stringify(s);
  for(let level=0;level<3;level++){
    const m=best(mate,level);
    assert.equal(result(next(mate,m)).winner,-1);
    const a=best(s,level);
    assert.deepEqual(moves(s).find(k=>k.from===a.from&&k.to===a.to),a);
    assert.equal(JSON.stringify(s),original);
  }
});
