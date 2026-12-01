/**
 * Единственный вход в эксперимент. Он работает с одним массивом и перед каждой
 * сортировкой копирует его. Генерация, копирование и проверка идут вне замера.
 */
function runBenchmark({ size, distribution }, sorting, onProgress = () => {}) {
  const repeats = 5;

  // Mulberry32 с фиксированным зерном для воспроизводимых наборов данных.
  let seed = 2026;
  function random() {
    seed = (seed + 0x6D2B79F5) | 0;
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  const input = sorting.generateArray(size, distribution, random, 1_000_000);
  const expected = input.slice().sort((a, b) => a - b);
  const warmup = input.slice(0, 1000);

  return sorting.algorithms.map((algorithm, index) => {
    for (let i = 0; i < 3; i++) sorting.sort(algorithm, warmup.slice());
    const trial = input.slice();
    const trialStart = performance.now();
    sorting.sort(algorithm, trial);
    // Короткие сортировки измеряем сериями, чтобы уменьшить погрешность таймера.
    const batch = performance.now() - trialStart < 1 ? 25 : 1;
    const times = [];
    let stats;
    for (let repeat = 0; repeat < repeats; repeat++) {
      const copies = Array.from({ length: batch }, () => input.slice());
      const started = performance.now();
      for (const array of copies) stats = sorting.sort(algorithm, array);
      times.push((performance.now() - started) / batch);

      if (copies.some((array) => array.some((value, i) => value !== expected[i]))) {
        throw new Error(`Проверьте результат сортировки «${algorithm.name}».`);
      }
    }
    times.sort((a, b) => a - b);

    onProgress(index + 1);
    return { id: algorithm.id, name: algorithm.name, time: times[2], ...stats };
  });
}

/** Worker получает общий код сортировок и методику замеров из локальных скриптов. */
function startBenchmarkWorker() {
  const source = `
    ${createSorting.toString()}
    ${runBenchmark.toString()}
    self.onmessage = ({ data }) => {
      const progress = (count) => self.postMessage({ count });
      const rows = runBenchmark(data, createSorting(), progress);
      self.postMessage({ rows });
    };
  `;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  try {
    return new Worker(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

if (typeof module === 'object') module.exports = runBenchmark;

