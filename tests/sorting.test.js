const { test } = require('node:test');
const assert = require('node:assert/strict');
const createSorting = require('../js/sorting.js');
const TracePlayer = require('../js/player.js');
const runBenchmark = require('../js/benchmark.js');

const sorting = createSorting();
const ascending = (a, b) => a - b;
const inputs = [
  [], [42], [5, 2, 4, 1, 3], [9, 9, 9], [9, 1, 9, 2, 1, 2],
  ...sorting.distributions.map(({ id }) => sorting.generateArray(100, id)),
];

for (const algorithm of sorting.algorithms) {
  test(`${algorithm.name}: сортировка и счётчики`, () => {
    for (const input of inputs) {
      const array = input.slice();
      const steps = [];
      const measured = input.slice();
      const tracedStats = sorting.sort(algorithm, array, steps);
      const measuredStats = sorting.sort(algorithm, measured);
      assert.deepEqual(array, input.slice().sort(ascending));
      assert.deepEqual(measured, array);
      assert.deepEqual(measuredStats, tracedStats);
    }
  });

  test(`${algorithm.name}: воспроизведение и сброс`, () => {
    const input = [5, 2, 4, 1, 3, 4, 2];
    const steps = [];
    const stats = sorting.sort(algorithm, input.slice(), steps);
    const reference = input.slice().sort(ascending);
    const player = new TracePlayer(() => {});
    player.load(input, steps);
    while (!player.done) {
      player.advance();
      player.sorted.forEach((flag, index) => {
        if (flag) assert.equal(player.array[index], reference[index]);
      });
    }
    assert.deepEqual(player.array, reference);
    assert.deepEqual(player.stats, stats);
    assert.ok(player.sorted.every((flag) => flag === 1));
    player.reset();
    assert.deepEqual(player.array, input);
    assert.equal(player.position, 0);
    assert.deepEqual(player.stats, { comparisons: 0, swaps: 0, writes: 0 });
  });
}

test('известное число сравнений для сортировки выбором и вставками', () => {
  const input = Array.from({ length: 100 }, (_, i) => i);
  const selection = sorting.algorithms.find(({ id }) => id === 'selection');
  const insertion = sorting.algorithms.find(({ id }) => id === 'insertion');
  assert.equal(sorting.sort(selection, input.slice()).comparisons, 4950);
  assert.deepEqual(sorting.sort(insertion, input.slice()), { comparisons: 99, swaps: 0, writes: 0 });
});

test('замер возвращает все шесть алгоритмов и сохраняет раздельные показатели', () => {
  const progress = [];
  const results = runBenchmark({ size: 100, distribution: 'reversed' }, sorting, (count) => progress.push(count));
  assert.deepEqual(progress, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(results.map(({ id }) => id), sorting.algorithms.map(({ id }) => id));
  const selection = results.find(({ id }) => id === 'selection');
  const insertion = results.find(({ id }) => id === 'insertion');
  assert.equal(selection.comparisons, 4950);
  assert.equal(insertion.swaps, 0);
  assert.ok(insertion.writes > 0);
  assert.ok(results.every(({ time }) => Number.isFinite(time) && time >= 0));
});

