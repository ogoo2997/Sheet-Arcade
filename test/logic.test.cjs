const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const cases = require('../src/cases.json');
const engine = fs.readFileSync(path.join(__dirname,'../src/engine.js'),'utf8');
const logic = fs.readFileSync(path.join(__dirname,'../src/logic.js'),'utf8');
const key = 'sunny.desk.v1';
function boot(m=new Map(),games=cases,storage=null) {
  const win = {DESK_CASES:games,localStorage:storage || {
    getItem:k=>m.has(k)?m.get(k):null,setItem:(k,v)=>m.set(k,v)
  }};
  win.window=win;
  vm.runInNewContext(engine+'\n'+logic,win);
  return win;
}
const copy = x => JSON.parse(JSON.stringify(x));
const inputs = c => c.givens.map((n,i)=>!n?i:-1).filter(i=>i>=0);
const wrong = (c,i) => c.solution[i]%9+1;
test('12 unique, graded and solvable cases, direct loading and progress persistence',()=>{
  const m = new Map(), {desk:d,Sudoku:S}=boot(m);
  assert.equal(d.state().caseIndex,0);
  assert.equal(d.state().saved,true);
  assert.equal(cases.length,12);
  assert.equal(new Set(cases.map(c=>c.solution.join(''))).size,12);
  assert.equal(new Set(cases.map(c=>c.givens.join(''))).size,12);
  for(const [i,c] of cases.entries()){
    assert.equal(c.level,Math.floor(i/3));
    assert.equal(S.countSolutions(c.givens),1);
    assert.equal(S.grade(c.givens),c.level);
    assert.equal(S.countSolutions(c.solution),1);
    assert(!c.solution.includes(0));
    assert(c.givens.every((n,j)=>!n||n===c.solution[j]));
    d.start(c.level,i);
    assert.deepEqual(copy(d.state().values),c.givens);
    const open = inputs(c);
    for(const [j,idx] of open.entries()){
      d.select(idx);
      assert.equal(d.enter(c.solution[idx]),j===open.length-1?'won':'ok');
    }
    assert.deepEqual(copy(d.state().values),c.solution);
    assert.equal(d.state().done,true);
    assert.equal(d.state().lost,false);
    assert.equal(d.state().canUndo,false);
    assert.equal(d.state().wins,i+1);
    assert.equal(d.enter(1),'noop');
    assert.equal(d.undo(),'noop');
    assert.deepEqual(copy(boot(m).desk.state()),copy(d.state()));
  }
});
test('keeps clues safe and state immutable, issues 3 strikes, retry preserves puzzle and resets counters',()=>{
  const m=new Map(),d=boot(m).desk,c=cases[0],i=inputs(c)[0];
  const snap=d.state();
  snap.values[0]=-100;
  snap.givens[1]=-100;
  snap.notes[i].push(3);
  assert.deepEqual(copy(d.state().values),c.givens);
  assert.deepEqual(copy(d.state().givens),c.givens);
  assert.equal(d.state().notes[i].length,0);
  d.select(c.givens.findIndex(Boolean));
  assert.equal(d.enter(1),'locked');
  assert.equal(d.erase(),'locked');
  d.select(i);
  d.arm(wrong(c,i));
  assert.equal(d.enter(wrong(c,i)),'wrong');
  assert.equal(d.state().armed,0);
  assert.equal(d.state().values[i],0);
  assert.equal(d.state().errors,1);
  assert.equal(d.enter(wrong(c,i)),'wrong');
  assert.equal(d.enter(wrong(c,i)),'dead');
  assert.equal(d.state().lost,true);
  assert.equal(d.state().done,false);
  const f=boot(m).desk;
  assert.equal(f.state().lost,true);
  for(const op of ['hint','undo','redo','erase','toggleNotes','enter','arm']) assert.equal(f[op](2),'noop');
  f.restart();
  assert.deepEqual(copy(f.state().values),c.givens);
  assert.equal(f.state().hints,3);
  assert.equal(f.state().errors,0);
});
test('pencil toggles, peer and non-peer notes, erase, undo and redo persist across sessions',()=>{
  const m=new Map(),d=boot(m).desk,c=cases[0],open=inputs(c),i=open[0],digit=c.solution[i];
  const box=n=>Math.floor(n/27)*3+Math.floor(n%9/3);
  const peer=n=>n%9===i%9||Math.floor(n/9)===Math.floor(i/9)||box(n)===box(i);
  const j=open.find(n=>n!==i&&peer(n)),k=open.find(n=>!peer(n));
  d.toggleNotes();
  d.arm(digit);
  for(const n of [j,k]){d.select(n); assert.equal(d.enter(digit),'note');}
  assert.deepEqual(copy(d.state().notes[k]),[digit]);
  d.enter(digit);assert.deepEqual(copy(d.state().notes[k]),[]);
  d.enter(digit);
  assert.equal(d.state().errors,0);
  assert.equal(d.state().armed,digit);
  d.toggleNotes();assert.equal(d.state().armed,0);
  d.select(i);d.enter(digit);
  assert.deepEqual(copy(d.state().notes[j]),[]);
  assert.deepEqual(copy(d.state().notes[k]),[digit]);
  d.undo();
  assert.deepEqual(copy(d.state().notes[j]),[digit]);
  const f=boot(m).desk;
  assert.deepEqual(copy(f.state()),copy(d.state()));
  f.redo();assert.equal(f.state().values[i],digit);
  assert.equal(f.erase(),'ok');
  assert.equal(f.state().values[i],0);
  f.undo();assert.equal(f.state().values[i],digit);
  f.arm(1);
  assert.equal(boot(m).desk.state().armed,0);
});
test('remaining hints, irreversible usage, full digit handoff, win via hint',()=>{
  const d=boot().desk,c=cases[0],open=inputs(c);
  d.select(c.givens.findIndex(Boolean));d.hint();assert.equal(d.state().selected,open[0]);
  d.undo();assert.equal(d.state().hints,2);
  d.hint();d.hint();assert.equal(d.hint(),'noop');
  d.restart();
  const digit=c.solution[open[0]], cells=open.filter(n=>c.solution[n]===digit);
  d.arm(digit);
  for(const n of cells){d.select(n);d.enter(digit);}
  assert.equal(d.state().armed,0);
  const other=open.filter(n=>c.solution[n]!==digit);
  d.select(other[0]);assert.equal(d.enter(digit),'noop');assert.equal(d.state().errors,0);
  const last=other.pop();
  for(const i of other){d.select(i);d.enter(c.solution[i]);}
  d.select(last);assert.equal(d.hint(),'won');assert.equal(d.state().wins,1);
});
test('storage failure, malformed, non-overwriting concurrent windows, no pollution of original save',()=>{
  const m=new Map([['sunny.sudoku.v1','base']]);
  const a=boot(m).desk,b=boot(m).desk;
  a.hint();b.toggleNotes();assert.equal(b.state().saved,false);
  assert.equal(boot(m).desk.state().pencil,false);
  assert.equal(boot(m).desk.state().hints,2);
  assert.equal(m.get('sunny.sudoku.v1'),'base');
  for(const invalid of ['null','not-json','{}']){
    m.set(key,invalid);
    const c=boot(m).desk;
    assert.equal(c.state().saved,false);
    c.hint();assert.equal(m.get(key),invalid);
  }
  const no=boot(m,cases,{getItem(){throw Error('blocked');}}).desk;
  no.hint();assert.equal(no.state().saved,false);
  let denied=true,raw=null;
  const cap=boot(m,cases,{getItem:()=>raw,setItem:(k,v)=>{if(denied)throw Error();raw=v;}}).desk;
  assert.equal(cap.state().saved,false);
  cap.hint();denied=false;cap.select(1);
  assert.equal(cap.state().saved,true);
  assert.equal(JSON.parse(raw).slots[0].hints,2);
});
test('new generated games support all levels with or without bank, and invalid commands are ignored',()=>{
  const m=new Map(), d=boot(m,[]).desk;
  for(let l=0;l<4;l++){
    d.start(l);assert.equal(d.state().caseIndex,-1);assert.equal(d.state().level,l);
    d.hint();assert.deepEqual(copy(boot(m,[]).desk.state()),copy(d.state()));
  }
  const old=copy(d.state());
  for(const n of [-2,100,NaN,'2',null]){
    for(const op of ['arm','enter','start','select'])assert.equal(d[op](n),'noop');
  }
  assert.deepEqual(copy(d.state()),old);
});
test('bank tabs keep independent attempts, undo, notes, selection, lives, hints, loss and victory',()=>{
  const m=new Map(), d=boot(m).desk, initial=cases.map(c=>c.givens.filter(Boolean).length);
  assert.deepEqual(copy(d.progress()),initial);
  const snapshots=[];
  for(const [i,c] of cases.entries()){
    assert.equal(d.openCase(i),'ok');
    if(i===0){
      for(const n of inputs(c)){d.select(n); d.enter(c.solution[n]);}
      initial[i]=81;
    }else if(i===1){
      const n=inputs(c)[0];
      for(let j=0;j<3;j++) d.enter(wrong(c,n));
    }else{
      const [a,b]=inputs(c);
      d.select(a);d.hint();d.select(b);
      d.enter(wrong(c,b));d.toggleNotes();d.enter(i%9+1);
      initial[i]++;
    }
    snapshots.push(copy(d.state()));
    d.arm(2);
  }
  assert.deepEqual(copy(d.progress()),initial);
  d.start(3);d.hint();
  const f=boot(m).desk;
  assert.equal(f.state().caseIndex,-1);
  for(let i=11;i>=0;i--){
    f.openCase(i);
    assert.deepEqual(copy(f.state()),snapshots[i]);
    assert.deepEqual(copy(f.progress()),initial);
  }
  assert.equal(f.state().done,true);
  assert.equal(f.openCase(12),'noop');
  assert.equal(f.openCase(-1),'noop');
  f.openCase(1);assert.equal(f.state().lost,true);
  f.start(0,1);assert.equal(f.state().lost,false);
  f.openCase(5);f.undo();assert.deepEqual(copy(f.state().notes).flat(),[]);
  f.restart();assert.equal(f.progress()[5],initial[5]-1);
  f.openCase(0);assert.equal(f.state().wins,1);assert.equal(f.state().done,true);
  assert.equal(JSON.parse(m.get(key)).random,null);
});
