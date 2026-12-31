/* Sumi Sudoku | Deterministic puzzle generation and explainable solving.
 * 81 cells, row-major, 0 = blank. A bit at position n - 1 denotes digit n.
 * No clock, network, storage or UI dependency when a seed is supplied.
 */
(function (root) {
  'use strict';
  const ALL = 511;
  const range = n => Array.from({ length: n }, (_, i) => i);
  const cells = range(81);
  const units = range(27).map(() => []); // rows, columns, boxes
  const groups = cells.map(i => {
    const r = (i / 9) | 0, c = i % 9;
    const ids = [r, 9 + c, 18 + 3 * ((r / 3) | 0) + ((c / 3) | 0)];
    for (const u of ids) units[u].push(i);
    return ids;
  });
  const peers = groups.map((g, i) =>
    [...new Set(g.flatMap(u => units[u]))].filter(j => j !== i));
  const size = new Uint8Array(512), digit = new Uint8Array(512);
  for (let b = 1; b <= ALL; b++) {
    size[b] = size[b & (b - 1)] + 1;
    if (size[b] === 1) digit[b] = 32 - Math.clz32(b);
  }
  const bits = n => n ? 1 << (n - 1) : 0;
  function digits(mask) {
    const a = [];
    for (; mask; mask &= mask - 1) a.push(digit[mask & -mask]);
    return a;
  }
  function valid(board) {
    return board != null && board.length === 81 &&
      cells.every(i => Number.isInteger(board[i]) && board[i] >= 0 && board[i] <= 9);
  }
  function candidates(board, i) {
    if (!Number.isInteger(i) || i < 0 || i >= 81 || !valid(board) || board[i]) return [];
    let mask = ALL;
    for (const j of peers[i]) mask &= ~bits(board[j]);
    return digits(mask);
  }

  function randomSource(seed) {
    const s = String(seed);
    let state = 2166136261;
    for (let i = 0; i < s.length; i++) state = Math.imul(state ^ s.charCodeAt(i), 16777619);
    return function () {
      state = (state + 0x6d2b79f5) | 0;
      let t = Math.imul(state ^ (state >>> 15), state | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(array, rng) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  // Enumerate with minimum remaining values. Random ordering is used only
  // to construct a full grid, never as evidence of uniqueness.
  function search(board, limit, rng) {
    const used = new Uint16Array(27), blanks = [];
    for (let i = 0; i < 81; i++) {
      if (!board[i]) { blanks.push(i); continue; }
      const bit = bits(board[i]);
      for (const u of groups[i]) {
        if (used[u] & bit) return 0;
        used[u] |= bit;
      }
    }
    if (rng) shuffle(blanks, rng);
    let count = 0;
    function visit(p) {
      if (p === blanks.length) return ++count >= limit;
      let smallest = 10, best = p, mask = 0;
      for (let k = p; k < blanks.length; k++) {
        const g = groups[blanks[k]];
        const m = ALL & ~(used[g[0]] | used[g[1]] | used[g[2]]);
        if (size[m] < smallest) {
          best = k; mask = m; smallest = size[m];
          if (smallest <= 1) break;
        }
      }
      if (!mask) return false;
      const i = blanks[best], g = groups[i];
      blanks[best] = blanks[p]; blanks[p] = i;
      while (mask) {
        let choice = mask;
        if (rng && size[mask] > 1) {
          let skip = Math.floor(rng() * size[mask]);
          while (skip-- > 0) choice &= choice - 1;
        }
        const bit = choice & -choice;
        mask ^= bit;
        used[g[0]] |= bit; used[g[1]] |= bit; used[g[2]] |= bit;
        if (rng) board[i] = digit[bit];
        if (visit(p + 1)) return true;
        used[g[0]] ^= bit; used[g[1]] ^= bit; used[g[2]] ^= bit;
      }
      blanks[p] = blanks[best]; blanks[best] = i;
      return false;
    }
    visit(0);
    return count;
  }
  function countSolutions(board, limit = 2) {
    return valid(board) && Number.isSafeInteger(limit) && limit > 0 ? search(board, limit) : 0;
  }

  // Human solver. The same candidate eliminations drive grading and hints.
  // m[i] === 0 means a filled cell (contradictions are checked separately).
  function init(board) {
    const used = new Uint16Array(27), m = new Uint16Array(81);
    let todo = 0;
    for (const i of cells) {
      if (!board[i]) { todo++; continue; }
      const b = bits(board[i]);
      for (const u of groups[i]) {
        if (used[u] & b) return null;
        used[u] |= b;
      }
    }
    for (const i of cells) if (!board[i]) {
      const g = groups[i];
      m[i] = ALL & ~(used[g[0]] | used[g[1]] | used[g[2]]);
      if (!m[i]) return null;
    }
    return { m, used, todo };
  }
  function place(s, i, b) {
    s.m[i] = 0;
    s.todo--;
    for (const u of groups[i]) s.used[u] |= b;
    for (const j of peers[i]) {
      if ((s.m[j] & b) && !(s.m[j] ^= b)) return false;
    }
    return true;
  }
  function single(s, preferred) {
    if (size[s.m[preferred]] === 1) return { i: preferred, b: s.m[preferred] };
    for (let i = 0; i < 81; i++) if (size[s.m[i]] === 1) return { i, b: s.m[i] };
    let first;
    for (let u = 0; u < 27; u++) {
      let once = 0, many = 0;
      for (const i of units[u]) {
        many |= once & s.m[i];
        once |= s.m[i];
      }
      if ((once | s.used[u]) !== ALL) return { invalid: true };
      const unique = once & ~many;
      if (!unique) continue;
      for (const i of units[u]) {
        const b = s.m[i] & unique;
        if (b) {
          if (size[b] !== 1) return { invalid: true };
          if (preferred < 0 || preferred === i) return { i, b, u };
          if (!first) first = { i, b, u };
        }
      }
    }
    return first;
  }
  const cellName = i => '第 ' + (1 + Math.floor(i / 9)) + ' 列第 ' + (1 + i % 9) + ' 欄';
  const unitName = u => u < 9 ? '第 ' + (u + 1) + ' 列' :
    u < 18 ? '第 ' + (u - 8) + ' 欄' : '第 ' + (u - 17) + ' 宮';

  // If all candidates for b in a unit lie in one intersecting unit, b can
  // be removed from the rest of the latter unit (both pointing and claiming).
  function locked(m, steps) {
    for (let u = 0; u < 27; u++) {
      for (let b = 1; b <= 256; b <<= 1) {
        let row = -1, col = -1, box = -1, n = 0;
        for (const i of units[u]) if (m[i] & b) {
          const g = groups[i];
          if (!n++) { row = g[0]; col = g[1]; box = g[2]; }
          else {
            if (g[0] !== row) row = -1;
            if (g[1] !== col) col = -1;
            if (g[2] !== box) box = -1;
          }
        }
        if (n < 2 || n > 3) continue;
        const v = u < 18 ? box : Math.max(row, col);
        if (v < 0) continue;
        let changed = false;
        const removed = steps && [];
        for (const i of units[v]) if ((m[i] & b) && !groups[i].includes(u)) {
          if (steps) removed.push([i, b]);
          m[i] ^= b;
          changed = true;
        }
        if (changed) {
          if (steps) steps.push({ kind: 'locked', removed,
            needs: units[u].filter(i => !groups[i].includes(v)).map(i => [i, b]),
            clue: '觀察' + unitName(u) + '和' + unitName(v) +
              '的交集。有一個數字在前者只能放進交集，所以能從後者的其他空格刪除。',
            text: unitName(u) + '的 ' + digit[b] +
            ' 只可能在' + unitName(v) + '，可從' + unitName(v) + '的其餘格排除 ' + digit[b] + '。' });
          return true;
        }
      }
    }
    return false;
  }
  function pair(m, steps) {
    for (let u = 0; u < 27; u++) {
      const line = units[u];
      for (let p = 0; p < 8; p++) {
        const i = line[p], mask = m[i];
        if (size[mask] !== 2) continue;
        for (let q = p + 1; q < 9; q++) {
          const j = line[q];
          if (m[j] !== mask) continue;
          let changed = false;
          const removed = steps && [];
          for (const k of line) if (k !== i && k !== j && (m[k] & mask)) {
            if (steps) removed.push([k, m[k] & mask]);
            m[k] &= ~mask;
            changed = true;
          }
          if (changed) {
            if (steps) steps.push({ kind: 'pair', removed, needs: [[i, ALL], [j, ALL]],
              clue: '看看' + cellName(i) + '與' + cellName(j) +
                '。兩格只有相同的兩個候選數，可以從' + unitName(u) + '的其餘格排除這兩個數字。',
              text: cellName(i) + '和' + cellName(j) +
              '都只剩 ' + digits(mask).join('、') + '，可從' + unitName(u) + '的其餘格排除這兩個數字。' });
            return true;
          }
        }
      }
    }
    return false;
  }
  function rate(board) {
    const s = init(board);
    if (!s) return -1;
    let score = 0;
    while (s.todo) {
      const a = single(s, -1);
      if (a) {
        if (a.invalid || !place(s, a.i, a.b)) return -1;
        if (a.u !== undefined && !score) score = 1;
      } else if (locked(s.m) || pair(s.m)) score = 2;
      else return 3;
    }
    return score;
  }
  function grade(board) {
    return valid(board) && search(board, 2) === 1 ? rate(board) : -1;
  }
  // Trace only the eliminations used by this particular placement, so the
  // player doesn't have to read deductions about unrelated areas of the grid.
  function relevant(steps, a) {
    if (!steps.length) return steps;
    const needed = new Uint16Array(81), out = [];
    if (a.u === undefined) needed[a.i] = ALL;
    else for (const i of units[a.u]) needed[i] = a.b;
    for (let p = steps.length - 1; p >= 0; p--) {
      const step = steps[p];
      if (!step.removed.some(([i, mask]) => needed[i] & mask)) continue;
      out.unshift(step);
      for (const [i, mask] of step.needs) needed[i] |= mask;
    }
    return out;
  }
  // The first two stages guide the player without naming the answer. The
  // final explanation remains available to older interfaces in a single step.
  function staged(index, digit, kind, title, why, explanation) {
    const where=(kind==='mistake' ? '回頭檢查' : '先看') + cellName(index) + '。';
    return {index,digit,kind,title,where,why,explanation,reason:explanation};
  }
  function singleClue(board,i) {
    const missing = groups[i].map(u => ({
      u, left: digits(ALL & ~units[u].reduce((m,j) => m | bits(board[j]), 0))
    })).sort((a,b) => a.left.length - b.left.length);
    const first=missing[0];
    if (first.left.length===1) return unitName(first.u)+'只剩一格空白。數一數，還缺哪個數字？';
    return unitName(first.u)+'還缺 '+first.left.join('、')+'。再對照'+
      unitName(missing[1].u)+'和'+unitName(missing[2].u)+'，把已經出現的數字劃掉。';
  }
  // Look for a concrete contradiction using just the techniques described by
  // this solver. Do not report a conflict from an arbitrary search branch.
  function contradiction(trial) {
    const state=init(trial);
    if (!state) return '';
    const occupied=Uint8Array.from(trial);
    let first='';
    for (;;) {
      for (const i of cells) if (!occupied[i] && !state.m[i])
        return first + cellName(i)+'會沒有任何候選數';
      for (let u=0;u<27;u++) {
        let possible=state.used[u];
        for (const i of units[u]) possible|=state.m[i];
        if (possible!==ALL)
          return first + unitName(u)+'會找不到位置放 '+digits(ALL & ~possible)[0];
      }
      const step=single(state,-1);
      if (step) {
        if (step.invalid) break;
        occupied[step.i]=digit[step.b];
        if (!first) first=cellName(step.i)+'就得填 '+digit[step.b]+'，接著推下去，';
        place(state,step.i,step.b);
      } else if (!(locked(state.m) || pair(state.m))) break;
    }
    return '';
  }
  function hint(board, solution, preferredIndex = -1) {
    if (!valid(board) || !valid(solution) || solution.includes(0) || !init(solution)) return null;
    const p = Number.isInteger(preferredIndex) && preferredIndex >= 0 && preferredIndex < 81
      ? preferredIndex : -1;
    const wrong = i => board[i] && board[i] !== solution[i];
    const error = wrong(p) ? p : cells.find(wrong);
    if (error !== undefined) {
      const clash = peers[error].find(j => board[j] === board[error]);
      const issue=cellName(error) + '的 ' + board[error] + (clash !== undefined ?
        ' 和' + cellName(clash) + '重複了。' : ' 會讓這題無法解完。');
      const why=clash!==undefined ? '和'+cellName(clash)+'的數字重複了。先擦掉這格再試試看。'
        : '這個數字雖然沒有重複，卻讓後面的格子無法填完。先擦掉它，重新列出候選數。';
      return staged(error,solution[error],'mistake','檢查填入的數字',
        why,issue+'這格應填 '+solution[error]+'。');
    }
    const s = init(board), steps = [];
    if (!s || !s.todo) return null;
    for (;;) {
      const a = single(s, p);
      if (a) {
        if (a.invalid) return null;
        const n = digit[a.b], hidden = a.u !== undefined, chain = relevant(steps, a);
        const kind = chain.length ? chain[0].kind : hidden ? 'hidden' : 'single';
        const title = { single: '唯一候選數', hidden: '唯一位置', locked: '區塊排除', pair: '裸數對' }[kind];
        const reason = hidden ? unitName(a.u) + '裡，只有' + cellName(a.i) + '能填 ' + n + '。'
          : (chain.length ? '這樣一來，' : '排除同列、同欄和同宮已有的數字後，') +
            cellName(a.i) + '只剩 ' + n + '。';
        const why = chain.length ? chain[0].clue : hidden ?
          '這格的候選數有 '+digits(s.m[a.i]).join('、')+'。哪一個在'+unitName(a.u)+
          '的其他空格都放不下？' : singleClue(board,a.i);
        return staged(a.i,n,kind,title,why,chain.map(t => t.text).join('') + reason);
      }
      if (!(locked(s.m, steps) || pair(s.m, steps))) break;
    }
    // Every remaining branch except the solution must lead to a contradiction.
    // Check this on the original grid before describing the alternatives.
    let i = s.m[p] ? p : -1;
    for (const k of cells) if (s.m[k] && (i < 0 || size[s.m[k]] < size[s.m[i]])) i = k;
    if (i < 0) return null;
    const n = solution[i], options=candidates(board,i), other = options.filter(d => d !== n);
    const trial = Array.from(board);
    let example='';
    for (const d of other) {
      trial[i] = d;
      if (search(trial, 1)) return null;
      if (!example) {
        const issue=contradiction(trial);
        if (issue) example=(other.length===1 ? '' : '例如，若填 '+d+'，') + issue+'。';
      }
    }
    return staged(i,n,'trial','反證推理',
      '先寫下候選數 '+options.join('、')+
        '。用筆記分別假設其中一個成立，看看哪種情況會讓其他格子無數可填。',
      cellName(i) + '若填 ' + other.join(' 或 ') +
        '，'+ (example && other.length===1 ? example : '繼續推理會產生矛盾。'+example) +
        '能完成整盤的選擇只有 ' + n + '。');
  }

  // Remove rotationally paired clues first, then individual clues if needed.
  // The score always comes from the logic required, not the clue count.
  const targets = [[40, 44], [32, 36], [27, 31], [24, 28]];
  function attempt(level, rng) {
    const solution = Array(81).fill(0);
    search(solution, 1, rng);
    const puzzle = solution.slice(), [low, high] = targets[level];
    const goal = low + Math.floor(rng() * (high - low + 1));
    let left = 81;
    function remove(i, j) {
      const next = left - (i === j ? 1 : 2);
      if (!puzzle[i] || !puzzle[j] || next < low) return false;
      puzzle[i] = puzzle[j] = 0;
      // On the last few removals, reject jumps past the desired strategy.
      const score = next <= high + 2 ? rate(puzzle) : -1;
      if (score > level || ((score < 0 || score === 3) && search(puzzle, 2) !== 1)) {
        puzzle[i] = solution[i]; puzzle[j] = solution[j];
        return false;
      }
      left = next;
      return left <= goal && score === level;
    }
    if (goal % 2 === 0) remove(40, 40);
    for (const i of shuffle(range(40), rng)) if (remove(i, 80 - i)) return { puzzle, solution };
    if (left <= high && rate(puzzle) === level) return { puzzle, solution };
    for (const i of shuffle(cells.slice(), rng)) if (remove(i, i)) return { puzzle, solution };
    if (left <= high && rate(puzzle) === level) return { puzzle, solution };
    return null;
  }
  // Original reference puzzles generated by this engine and verified at
  // each difficulty. Bound generation work on mobile even for unusual seeds.
  // Digit relabeling preserves the logical deduction paths and uniqueness.
  const reserve = [
    '601738290003652180002100300428060000300000002000020847006009400039416700014275609',
    '002701503000600200705004001400070980000906000019030007100800306004003000803507400',
    '000020400000000076007940010300000080209685704080000005040073200750000000008010000',
    '000007800000020059005406000009630080800904006040008300000100700160000000008050000'
  ];
  function generate(level, seed = Math.random()) {
    if (!Number.isInteger(level) || level < 0 || level > 3) throw new RangeError('level must be 0..3');
    const rng = randomSource(level + '|' + seed);
    for (let n = 0; n < 24; n++) {
      const game = attempt(level, rng);
      if (game) return game;
    }
    const map = [0, ...shuffle(digits(ALL), rng)];
    const puzzle = Array.from(reserve[level], n => map[n]);
    const solution = puzzle.slice();
    search(solution, 1, rng);
    return { puzzle, solution };
  }
  root.Sudoku = Object.freeze({ generate, countSolutions, candidates, grade, hint });
})(globalThis);
