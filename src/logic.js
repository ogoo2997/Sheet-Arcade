// Worksheet play state. No access to the main game's profile or personal files.
(function (root) {
  'use strict';
  const engine = root.Sudoku || globalThis.Sudoku;
  const bank = Array.isArray(root.DESK_CASES) ? root.DESK_CASES : [];
  const key = 'sunny.desk.v1', historyLimit = 128;
  const digits = [1,2,3,4,5,6,7,8,9];
  const within = (n,a,b) => Number.isInteger(n) && n >= a && n <= b;
  const grid = (a,max) => Array.isArray(a) && a.length === 81 && a.every(n => within(n,0,max));
  const same = (a,b) => a.every((n,i) => b[i] === n);
  const mark = d => 1 << (d-1);
  const block = i => 3 * Math.floor(i / 27) + Math.floor(i % 9 / 3);
  const peers = (i,j) => Math.floor(i/9) === Math.floor(j/9) || i%9 === j%9 || block(i) === block(j);
  let game, armed = 0, wins = 0, saved = false, lastRead;
  let slots = Array(bank.length).fill(null);

  function validGame(x) {
    if (!x || !within(x.level,0,3) || !within(x.caseIndex,-1,bank.length-1) ||
        !within(x.errors,0,3) || !within(x.hints,0,3) ||
        typeof x.pencil !== 'boolean' || !grid(x.givens,9) || !grid(x.solution,9) ||
        x.solution.includes(0) || !x.givens.includes(0) || x.givens.filter(Boolean).length < 24 ||
        x.givens.some((d,i) => d && d !== x.solution[i])) return false;
    if (x.caseIndex >= 0 && (x.level !== bank[x.caseIndex].level ||
        !same(x.givens,bank[x.caseIndex].givens) || !same(x.solution,bank[x.caseIndex].solution))) return false;
    const frame = t => t && within(t.selected,0,80) && grid(t.values,9) && grid(t.marks,511) &&
      t.values.every((n,i) => n ? n === x.solution[i] && !t.marks[i] : !x.givens[i]);
    const stack = a => Array.isArray(a) && a.length <= historyLimit &&
      a.every(t => frame(t) && t.values.includes(0));
    return frame(x) && stack(x.undo) && stack(x.redo) && !(x.errors >= 3 && !x.values.includes(0)) &&
      (x.caseIndex >= 0 || (engine.countSolutions(x.solution) === 1 && engine.grade(x.givens) === x.level));
  }
  function restore(data) {
    if (!data || !within(data.wins,0,Number.MAX_SAFE_INTEGER)) return false;
    if (data.schema === 2) {
      if (!Array.isArray(data.slots) || data.slots.length !== bank.length ||
          !data.slots.every((slot,n) => slot === null || (validGame(slot) && slot.caseIndex === n)) ||
          !within(data.active,-1,bank.length-1)) return false;
      if (data.active < 0 ? !(validGame(data.random) && data.random.caseIndex === -1)
                          : !data.slots[data.active]) return false;
      slots = data.slots;
      game = data.active < 0 ? data.random : slots[data.active];
      wins = data.wins;
    } else if (!data.schema && validGame(data)) {
      game = data;
      wins = game.wins;
      delete game.wins;
      if (game.caseIndex >= 0) slots[game.caseIndex] = game;
    } else return false;
    return true;
  }
  function save() {
    saved = false;
    try {
      // Do not replace a newer copy from a second tab or an unreadable save.
      if (lastRead === undefined || root.localStorage.getItem(key) !== lastRead) return;
      const raw = JSON.stringify({schema:2,wins,active:game.caseIndex,slots,
        random:game.caseIndex < 0 ? game : null});
      if (raw !== lastRead) root.localStorage.setItem(key, raw);
      lastRead = raw;
      saved = true;
    } catch (_) { /* in-memory play remains available */ }
  }
  const solved = () => !game.values.includes(0);
  const finished = () => game.errors >= 3 || solved();
  const full = d => game.values.filter(x => x === d).length >= 9;
  function reset(level,caseIndex,givens,solution) {
    game = {level,caseIndex,givens:givens.slice(),solution:solution.slice(),
      values:givens.slice(),marks:Array(81).fill(0),selected:givens.indexOf(0),
      pencil:false,errors:0,hints:3,undo:[],redo:[]};
    if (caseIndex >= 0) slots[caseIndex] = game;
    armed = 0;
    save();
    return 'ok';
  }
  function start(level=0,caseIndex=-1) {
    if (!within(level,0,3) || !within(caseIndex,-1,bank.length-1)) return 'noop';
    if (caseIndex !== -1) {
      const item = bank[caseIndex];
      if (item.level !== level) return 'noop';
      return reset(level,caseIndex,item.givens,item.solution);
    }
    const item = engine.generate(level);
    return reset(level,-1,item.puzzle,item.solution);
  }
  function restart() { return reset(game.level,game.caseIndex,game.givens,game.solution); }
  function openCase(i) {
    if (!within(i,0,bank.length-1)) return 'noop';
    if (!slots[i]) return start(bank[i].level,i);
    armed = 0;
    game = slots[i];
    save();
    return 'ok';
  }
  function progress() {
    return bank.map((c,i) => (slots[i] ? slots[i].values : c.givens).filter(Boolean).length);
  }
  function select(i) {
    if (!within(i,0,80)) return 'noop';
    game.selected = i;
    save();
    return 'ok';
  }
  function toggleNotes() {
    armed = 0;
    if (finished()) return 'noop';
    game.pencil = !game.pencil;
    save();
    return 'ok';
  }
  function arm(d) {
    if (!within(d,0,9) || (d && (finished() || full(d)))) return 'noop';
    armed = armed === d ? 0 : d;
    return 'ok';
  }
  // Hints spent and mistakes are permanent for the round, independent of undo.
  function frame() {
    return {values:game.values.slice(),marks:game.marks.slice(),selected:game.selected};
  }
  function remember() {
    game.undo.push(frame());
    if (game.undo.length > historyLimit) game.undo.shift();
    game.redo.length = 0;
  }
  function step(from,to) {
    armed = 0;
    if (finished() || !from.length) return 'noop';
    to.push(frame());
    const prior = from.pop();
    game.values = prior.values;
    game.marks = prior.marks;
    game.selected = prior.selected;
    save();
    return 'ok';
  }
  function stop() {
    game.pencil = false;
    game.undo.length = game.redo.length = armed = 0;
  }
  function place(i,d) {
    remember();
    game.values[i] = d;
    game.marks[i] = 0;
    for (let j=0; j<81; j++) if (peers(i,j)) game.marks[j] &= ~mark(d);
    if (armed && full(armed)) armed = 0;
    if (solved()) {
      wins++;
      stop();
      save();
      return 'won';
    }
    save();
    return 'ok';
  }
  function enter(d) {
    const i = game.selected;
    if (finished() || !within(d,1,9)) return 'noop';
    if (game.values[i]) return 'locked';
    if (full(d)) return 'noop';
    if (game.pencil) {
      remember();
      game.marks[i] ^= mark(d);
      save();
      return 'note';
    }
    if (game.solution[i] !== d) {
      armed = 0;
      if (++game.errors === 3) stop();
      save();
      return game.errors === 3 ? 'dead' : 'wrong';
    }
    return place(i,d);
  }
  function erase() {
    const i = game.selected;
    armed = 0;
    if (finished()) return 'noop';
    if (game.givens[i]) return 'locked';
    if (!game.values[i] && !game.marks[i]) return 'noop';
    remember();
    game.values[i] = game.marks[i] = 0;
    save();
    return 'ok';
  }
  function hint() {
    if (finished() || !game.hints) return 'noop';
    armed = 0;
    if (game.values[game.selected]) game.selected = game.values.indexOf(0);
    game.hints--;
    return place(game.selected,game.solution[game.selected]);
  }
  function state() {
    const {level,caseIndex,selected,pencil,errors,hints} = game;
    return {level,caseIndex,selected,pencil,armed,errors,hints,wins,saved,
      givens:game.givens.slice(),values:game.values.slice(),
      notes:game.marks.map(mask => digits.filter(d => mask & mark(d))),
      done:solved(),lost:errors === 3,canUndo:!!game.undo.length,canRedo:!!game.redo.length};
  }
  try {
    const raw = root.localStorage.getItem(key);
    if (raw === null) lastRead = null;
    else {
      const stored = JSON.parse(raw);
      if (restore(stored)) {lastRead = raw; saved = true;}
    }
  } catch (_) {}
  if (!game) start(0,bank.length ? 0 : -1);
  root.desk = Object.freeze({start,restart,openCase,progress,select,enter,erase,toggleNotes,hint,arm,state,
    undo:() => step(game.undo,game.redo),redo:() => step(game.redo,game.undo)});
})(window);
