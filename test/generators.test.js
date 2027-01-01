// Loads the generators in Node and checks correctness + timing.
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const files = [...html.matchAll(/<script src="js\/([^"]+)"><\/script>/g)].map((m) => m[1]).filter((f) => f === 'core.js' || f === 'shadegrid.js' || f === 'words.js' || f.startsWith('puzzles/'));
for (const f of files)
  vm.runInThisContext(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f });
const LG = globalThis.LG;
const only = process.argv[2];
const reps = +process.argv[3] || 5;
const assert = (c, m) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } };

for (const p of LG.puzzles) {
  if (only && p.id !== only) continue;
  for (const d of p.difficulties) {
    const times = [];
    for (let k = 0; k < reps; k++) {
      const rng = LG.makeRng(`${p.id}:${d}:${k}`);
      const t0 = Date.now();
      const out = p.generate(d, rng);
      times.push(Date.now() - t0);
      if (p.id === 'sudoku') {
        assert(LG.sudoku.countSolutions(out.puzzle, 2) === 1, 'sudoku unique');
        assert(out.puzzle.every((v, i) => !v || v === out.solution[i]), 'sudoku givens match');
        if (k === 0) console.log('  clues', out.puzzle.filter(Boolean).length);
      } else if (p.id === 'binary') {
        assert(LG.binary.countSolutions(out.puzzle, out.n, 2) === 1, 'binary unique');
        assert(LG.binary.violations(out.solution, out.n).size === 0, 'binary solution valid');
        if (k === 0) console.log('  givens', out.puzzle.filter((v) => v >= 0).length, '/', out.n * out.n);
      } else if (p.id === 'nonogram') {
        assert(LG.nonogram.lineSolvable(out.rows, out.cols, out.w, out.h), 'nono solvable');
        const mirrored = out.solution.every((v, i) => v === out.solution[(Math.floor(i / out.w) + 1) * out.w - 1 - (i % out.w)]);
        if (d !== 'easy') assert(!mirrored, 'nono not mirrored');
      } else if (p.id === 'mosaico') {
        const M = LG.mosaico, S = M.solve(out.n, out.clue, true);
        assert(S && S.every((v, i) => v === out.solution[i]), 'mosaico solvable to its solution');
        assert(out.clue.every((c, i) => c < 0 || c === M.zone(i, out.n).reduce((a, j) => a + out.solution[j], 0)), 'mosaico clues');
        if (k === 0) console.log('  clues', out.clue.filter((c) => c >= 0).length, '/', out.n * out.n);
      } else if (p.id === 'nonocolor') {
        assert(LG.nonocolor.lineSolvable(out.rows, out.cols, out.w, out.h), 'nonocolor solvable');
      } else if (p.id === 'nurikabe' || p.id === 'tapa') {
        const n = out.n, sol = out.solution, got = LG[p.id].solve(n, out.clue, true);
        assert(got && got.every((v, i) => v === sol[i]), p.id + ' solvable to its solution');
        assert(LG.shade.groups(n, (i) => sol[i] === 1).length === 1, p.id + ' one wall');
        assert(!LG.shade.squares(n).some((q) => q.every((i) => sol[i])), p.id + ' no pools');
        if (p.id === 'nurikabe') for (const c of LG.shade.groups(n, (i) => !sol[i])) {
          const nums = c.map((i) => out.clue[i]).filter(Boolean);
          assert(nums.length === 1 && nums[0] === c.length, 'nurikabe island size');
        }
        if (k === 0) console.log('  clues', out.clue.filter((c) => c).join(' '));
      } else if (p.id === 'calcudoku') {
        assert(LG.calcudoku.countSolutions(out.n, out.cages, 2) === 1, 'calc unique');
        for (const cg of out.cages) assert(LG.calcudoku.satisfies(cg.op, cg.t, cg.cells.map((i) => out.solution[i])), 'cage ok');
        assert(out.cages.reduce((a, c) => a + c.cells.length, 0) === out.n * out.n, 'cages cover');
      } else if (p.id === 'hitori') {
        assert(LG.hitori.countSolutions(out.grid, out.n, 2) === 1, 'hitori unique');
      } else if (p.id === 'logicgrid') {
        assert(LG.logicgrid.countSolutions(out, 2) === 1, 'logic grid unique');
        assert(out.clues.every((c) => LG.logicgrid.evalClue(c, out.solutionState) === 1), 'clues true');
        if (k === 0) console.log('  clues', out.clues.length);
      } else if (p.id === 'minas') {
        assert(out.mine.reduce((a, b) => a + b, 0) === out.m, 'mine count');
        assert(LG.minas.solvable(out.w, out.h, out.mine, out.count, out.start, out.m), 'minas no-guess');
      } else if (p.id === 'conecta') {
        const seen = new Set(out.paths.flat());
        assert(seen.size === out.n * out.n && out.paths.flat().length === out.n * out.n, 'conecta covers board once');
        assert(out.paths.length === out.k && out.paths.every((q) => q.length >= 3), 'conecta path count');
        const adj = (a, b) => Math.abs(a - b) === out.n || (Math.abs(a - b) === 1 && Math.floor(a / out.n) === Math.floor(b / out.n));
        assert(out.paths.every((q) => q.every((c, j) => !j || adj(q[j - 1], c))), 'conecta paths connected');
      } else if (p.id === 'recorrido') {
        const N = out.n * out.n;
        assert(new Set(out.path).size === N, 'recorrido hamiltonian');
        const adj = (a, b) => Math.abs(a - b) === out.n || (Math.abs(a - b) === 1 && Math.floor(a / out.n) === Math.floor(b / out.n));
        assert(out.path.every((c, j) => !j || adj(out.path[j - 1], c)), 'recorrido adjacent');
        const nums = out.path.map((c) => out.num[c]).filter(Boolean);
        assert(nums.join() === LG.range(out.k).map((x) => x + 1).join() && out.num[out.path[0]] === 1 && out.num[out.path[N - 1]] === out.k, 'recorrido order');
      } else if (p.id === 'solyluna') {
        assert(LG.solyluna.count(out.puzzle, new Map(out.signs), 2) === 1, 'solyluna unique');
        if (k === 0) console.log('  givens', out.puzzle.filter((v) => v >= 0).length, 'signs', out.signs.length);
      } else if (p.id === 'palabra') {
        const P = LG.palabra, W = P.words(out.len);
        assert(out.word.length === out.len && W.valid.has(out.word), 'palabra answer valid');
        if (k === 0 && d === p.difficulties[0]) {
          for (const L of [5, 6]) {
            const w = P.words(L);
            assert(w.answers.every((a) => a.length === L && /^[a-zñ]+$/.test(a)), 'palabra answers ' + L);
            assert(new Set(w.answers).size === w.answers.length, 'palabra answers unique ' + L);
            assert(LG.WORDS['g' + L].length % L === 0, 'palabra guesses ' + L);
            console.log(`  ${L} letras: ${w.answers.length} soluciones, ${w.valid.size} válidas`);
          }
          assert(P.score('perro', 'rorro').join() === '0,0,2,2,2', 'palabra score dup');
          assert(P.score('arbol', 'llama').join() === '1,0,1,0,0', 'palabra score present');
          assert(P.score('canal', 'aaaaa').join() === '0,2,0,2,0', 'palabra score greens');
          assert(P.strictError(['carta'], 'cerdo', 'sopla') !== null && P.strictError(['carta'], 'cerdo', 'curva') === null, 'palabra strict');
          assert(P.norm('CANCIÓN') === 'cancion' && P.norm('Ñu') === 'ñu', 'palabra norm');
        }
      } else if (p.id === 'codigo') {
        const sc = LG.codigo.score(out.code, out.code);
        assert(sc[0] === out.pegs, 'codigo self score');
        assert(LG.codigo.score([0, 0, 1, 2], [0, 1, 0, 3]).join() === '1,2', 'codigo score');
      } else if (p.id === 'starbattle') {
        assert(LG.starbattle.countSolutions(out.n, out.regions, 2) === 1, 'star unique');
        assert(new Set(out.regions).size === out.n, 'star regions');
      }
    }
    console.log(`${p.id} ${d}: avg ${Math.round(times.reduce((a, b) => a + b) / reps)}ms max ${Math.max(...times)}ms`);
  }
}
