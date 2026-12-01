/**
 * Общее ядро анимации и сравнения. Фабрика позволяет запустить этот же код
 * в Web Worker, созданном локально из Blob.
 */
function createSorting() {
  class SortOperations {
    constructor(array, steps) {
      this.array = array;
      this.steps = steps;
      this.stats = { comparisons: 0, swaps: 0, writes: 0 };
    }

    compare(i, j) {
      return this.compareValues(this.array[i], this.array[j], i, j);
    }

    compareValues(x, y, i, j, nx, ny) {
      this.stats.comparisons++;
      this.steps?.push({ type: 'compare', x, y, i, j, nx, ny });
      return x - y;
    }

    swap(i, j) {
      const x = this.array[i];
      const y = this.array[j];
      this.array[i] = y;
      this.array[j] = x;
      this.stats.swaps++;
      this.steps?.push({ type: 'swap', i, j, x, y });
    }

    write(i, value) {
      const old = this.array[i];
      this.array[i] = value;
      this.stats.writes++;
      this.steps?.push({ type: 'write', i, value, old });
    }

    markSorted(i) {
      this.steps?.push({ type: 'sorted', i });
    }
  }

  function bubbleSort(t) {
    for (let end = t.array.length - 1; end > 0; end--) {
      let swapped = false;
      for (let j = 0; j < end; j++) {
        if (t.compare(j, j + 1) > 0) {
          t.swap(j, j + 1);
          swapped = true;
        }
      }
      t.markSorted(end);
      if (!swapped) break;
    }
  }

  function selectionSort(t) {
    const n = t.array.length;
    for (let i = 0; i < n - 1; i++) {
      let min = i;
      for (let j = i + 1; j < n; j++) {
        if (t.compare(j, min) < 0) min = j;
      }
      if (min !== i) t.swap(i, min);
      t.markSorted(i);
    }
  }

  function insertionSort(t) {
    const a = t.array;
    for (let i = 1; i < a.length; i++) {
      const key = a[i];
      let j = i - 1;
      while (j >= 0 && t.compareValues(a[j], key, j, -1, undefined, 'ключ') > 0) {
        t.write(j + 1, a[j]);
        j--;
      }
      if (j + 1 !== i) t.write(j + 1, key);
    }
  }

  function mergeSort(t) {
    const a = t.array;
    const buffer = new Array(Math.ceil(a.length / 2));

    function merge(lo, mid, hi) {
      const count = mid - lo + 1;
      for (let i = 0; i < count; i++) buffer[i] = a[lo + i];

      let left = 0;
      let right = mid + 1;
      let target = lo;
      while (left < count && right <= hi) {
        if (t.compareValues(buffer[left], a[right], -1, right, 'элемент буфера') <= 0) {
          t.write(target++, buffer[left++]);
        } else {
          t.write(target++, a[right++]);
        }
      }
      while (left < count) t.write(target++, buffer[left++]);
    }

    function divide(lo, hi) {
      if (lo >= hi) return;
      const mid = Math.floor((lo + hi) / 2);
      divide(lo, mid);
      divide(mid + 1, hi);
      merge(lo, mid, hi);
    }

    divide(0, a.length - 1);
  }

  function quickSort(t) {
    const a = t.array;

    function divide(lo, hi) {
      while (lo < hi) {
        const pivot = a[Math.floor((lo + hi) / 2)];
        let i = lo;
        let j = hi;
        while (i <= j) {
          while (t.compareValues(a[i], pivot, i, -1, undefined, 'опорное значение') < 0) i++;
          while (t.compareValues(a[j], pivot, j, -1, undefined, 'опорное значение') > 0) j--;
          if (i <= j) {
            if (i < j) t.swap(i, j);
            i++;
            j--;
          }
        }
        // Рекурсия обрабатывает меньшую часть, чтобы ограничить глубину стека.
        if (j - lo < hi - i) {
          divide(lo, j);
          lo = i;
        } else {
          divide(i, hi);
          hi = j;
        }
      }
    }

    divide(0, a.length - 1);
  }

  function heapSort(t) {
    const n = t.array.length;

    function siftDown(i, size) {
      for (;;) {
        let largest = i;
        const left = 2 * i + 1;
        const right = 2 * i + 2;
        if (left < size && t.compare(left, largest) > 0) largest = left;
        if (right < size && t.compare(right, largest) > 0) largest = right;
        if (largest === i) return;
        t.swap(i, largest);
        i = largest;
      }
    }

    for (let i = Math.floor(n / 2) - 1; i >= 0; i--) siftDown(i, n);
    for (let end = n - 1; end > 0; end--) {
      t.swap(0, end);
      t.markSorted(end);
      siftDown(0, end);
    }
  }

  const algorithms = [
    { id: 'bubble', name: 'Пузырьком', sort: bubbleSort,
      description: 'Сравнивает соседние элементы. После каждого прохода наибольший из оставшихся элементов занимает своё место в конце.' },
    { id: 'selection', name: 'Выбором', sort: selectionSort,
      description: 'Находит минимум в неотсортированной части и одним обменом ставит его в начало этой части.' },
    { id: 'insertion', name: 'Вставками', sort: insertionSort,
      description: 'Вставляет очередное значение в упорядоченную часть массива, сдвигая большие элементы вправо.' },
    { id: 'merge', name: 'Слиянием', sort: mergeSort,
      description: 'Делит массив пополам и сливает отсортированные части по порядку. Левая половина копируется во вспомогательный буфер.' },
    { id: 'quick', name: 'Быстрая', sort: quickSort,
      description: 'Разделяет массив относительно опорного значения и сортирует получившиеся части.' },
    { id: 'heap', name: 'Пирамидальная', sort: heapSort,
      description: 'Собирает двоичную кучу и переносит максимум в конец массива. После каждого переноса восстанавливает кучу.' },
  ];

  const distributions = [
    { id: 'random', name: 'Случайный' },
    { id: 'sorted', name: 'Отсортированный' },
    { id: 'reversed', name: 'Обратно отсортированный' },
    { id: 'nearly', name: 'Почти отсортированный' },
  ];

  function generateArray(size, distribution, random = Math.random, max = 99) {
    const array = Array.from({ length: size }, () => 1 + Math.floor(random() * max));
    if (distribution === 'random') return array;
    array.sort((a, b) => a - b);
    if (distribution === 'reversed') array.reverse();
    if (distribution === 'nearly') {
      const swaps = Math.max(1, Math.round(size * 0.05));
      for (let k = 0; k < swaps && size > 1; k++) {
        const i = Math.floor(random() * (size - 1));
        const j = Math.min(size - 1, i + 1 + Math.floor(random() * 3));
        [array[i], array[j]] = [array[j], array[i]];
      }
    }
    return array;
  }

  function sort(algorithm, array, steps) {
    const operations = new SortOperations(array, steps);
    algorithm.sort(operations);
    steps?.push({ type: 'done' });
    return operations.stats;
  }

  return { algorithms, distributions, generateArray, sort };
}

if (typeof module === 'object') module.exports = createSorting;

