const sorting = createSorting();
const byId = (id) => document.getElementById(id);
const numbers = new Intl.NumberFormat('ru-RU');
const milliseconds = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 3 });

function fillSelect(select, options) {
  for (const option of options) select.add(new Option(option.name, option.id));
}

function describeStep(step) {
  if (!step) return 'Исходный массив.';
  switch (step.type) {
    case 'compare': {
      const left = step.nx ?? `a[${step.i}]`;
      const right = step.ny ?? `a[${step.j}]`;
      const relation = step.x > step.y ? '>' : step.x < step.y ? '<' : '=';
      return `Сравниваем ${left} (${step.x}) и ${right} (${step.y}). ${step.x} ${relation} ${step.y}.`;
    }
    case 'swap':
      return `Меняем местами a[${step.i}] и a[${step.j}] — ${step.x} и ${step.y}.`;
    case 'write':
      return `Записываем ${step.value} в a[${step.i}]. Прежнее значение — ${step.old}.`;
    case 'sorted':
      return `Элемент a[${step.i}] занял итоговое место.`;
    case 'done':
      return 'Массив отсортирован.';
  }
}

const algorithmSelect = byId('algorithm');
const visualType = byId('visual-type');
const visualSize = byId('visual-size');
const visualCount = byId('visual-count');
const customArray = byId('custom-array');
const customError = byId('custom-error');
const play = byId('play');
const next = byId('next');
const speed = byId('speed');
const stepText = byId('step');
const counters = Object.fromEntries(['comparisons', 'swaps', 'writes', 'position'].map((id) => [id, byId(id)]));
const renderer = new BarRenderer(byId('bars'));
const player = new TracePlayer(() => {
  renderer.render(player);
  for (const [key, value] of Object.entries(player.stats)) counters[key].textContent = numbers.format(value);
  counters.position.textContent = `${numbers.format(player.position)} / ${numbers.format(player.steps.length)}`;
  stepText.setAttribute('aria-live', player.playing ? 'off' : 'polite');
  stepText.textContent = describeStep(player.current);
  next.disabled = player.done;
  play.textContent = player.playing ? 'Пауза' : player.done ? 'Повторить' : player.position ? 'Продолжить' : 'Старт';
});

let input;
function loadTrace() {
  const algorithm = sorting.algorithms.find((item) => item.id === algorithmSelect.value);
  const steps = [];
  sorting.sort(algorithm, input.slice(), steps);
  byId('algorithm-note').textContent = algorithm.description;
  player.load(input, steps);
}

function clearCustomError() {
  customError.textContent = '';
  customArray.removeAttribute('aria-invalid');
}

function newArray() {
  clearCustomError();
  input = sorting.generateArray(visualSize.valueAsNumber, visualType.value);
  visualCount.value = input.length;
  loadTrace();
}

function updateSpeed() {
  player.speed = Math.round(1000 ** (speed.valueAsNumber / 100));
  byId('speed-label').value = `${numbers.format(player.speed)} шагов/с`;
}

fillSelect(algorithmSelect, sorting.algorithms);
fillSelect(visualType, sorting.distributions);
algorithmSelect.addEventListener('change', loadTrace);
visualType.addEventListener('change', newArray);
visualSize.addEventListener('input', newArray);
byId('generate').addEventListener('click', newArray);
byId('custom-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const tokens = customArray.value.trim().split(/[\s,;]+/);
  const values = tokens.map(Number);
  if (values.length < 2 || values.length > 100 || tokens.some((token) => !/^\d{1,3}$/.test(token) || Number(token) < 1)) {
    customArray.setAttribute('aria-invalid', 'true');
    customError.textContent = 'Введите от 2 до 100 целых чисел от 1 до 999 через запятую или пробел.';
    return;
  }
  clearCustomError();
  input = values;
  visualSize.value = values.length;
  visualCount.value = values.length;
  loadTrace();
});

play.addEventListener('click', () => {
  if (player.playing) player.pause();
  else player.play();
});
next.addEventListener('click', () => {
  player.pause();
  player.advance();
});
byId('reset').addEventListener('click', () => player.reset());
speed.addEventListener('input', updateSpeed);

const benchmarkForm = byId('benchmark-form');
const benchmarkType = byId('benchmark-type');
const benchmarkSize = byId('benchmark-size');
const benchmarkRun = byId('benchmark-run');
const benchmarkStop = byId('benchmark-stop');
const benchmarkStatus = byId('benchmark-status');
const results = byId('results');
const metric = byId('metric');
let worker;
let rows = [];

function formatResult(value, key) {
  if (key !== 'time') return numbers.format(value);
  const rounded = milliseconds.format(value);
  return rounded === '0' ? '≈ 0' : rounded;
}

function drawChart() {
  const key = metric.value;
  const maximum = Math.max(1e-9, ...rows.map((row) => row[key]));
  const bars = rows.map((row) => {
    const item = document.createElement('li');
    const label = document.createElement('span');
    const track = document.createElement('span');
    const fill = document.createElement('span');
    const value = document.createElement('span');
    label.textContent = row.name;
    track.className = 'track';
    track.setAttribute('aria-hidden', 'true');
    fill.className = 'fill';
    fill.style.width = `${100 * row[key] / maximum}%`;
    track.append(fill);
    value.className = 'value';
    value.textContent = formatResult(row[key], key);
    item.append(label, track, value);
    return item;
  });
  byId('benchmark-bars').replaceChildren(...bars);
}

function toggleBenchmarkControls(running) {
  benchmarkType.disabled = running;
  benchmarkSize.disabled = running;
  benchmarkRun.disabled = running;
  benchmarkStop.hidden = !running;
}

function finishBenchmark(message) {
  worker?.terminate();
  worker = null;
  toggleBenchmarkControls(false);
  benchmarkStatus.textContent = message;
}

function showResults(records) {
  rows = records;
  const body = byId('result-rows');
  body.replaceChildren();
  for (const row of rows) {
    const tr = body.insertRow();
    const th = document.createElement('th');
    th.scope = 'row';
    th.textContent = row.name;
    tr.append(th);
    for (const key of ['time', 'comparisons', 'swaps', 'writes']) tr.insertCell().textContent = formatResult(row[key], key);
  }
  drawChart();
  results.hidden = false;
}

fillSelect(benchmarkType, sorting.distributions);
benchmarkForm.addEventListener('submit', (event) => {
  event.preventDefault();
  if (worker || !benchmarkForm.reportValidity()) return;
  const size = benchmarkSize.valueAsNumber;
  const distribution = benchmarkType.value;
  results.hidden = true;
  toggleBenchmarkControls(true);
  benchmarkStatus.textContent = 'Замер выполняется…';
  try {
    worker = startBenchmarkWorker();
    worker.onmessage = ({ data }) => {
      if (data.rows) {
        showResults(data.rows);
        const name = sorting.distributions.find((item) => item.id === distribution).name;
        finishBenchmark(`${name} массив, ${numbers.format(size)} элементов.`);
      } else {
        benchmarkStatus.textContent = `Проверено алгоритмов — ${data.count} из ${sorting.algorithms.length}.`;
      }
    };
    worker.onerror = (event) => {
      event.preventDefault();
      finishBenchmark('Замер завершился с ошибкой. Можно запустить его снова.');
    };
    worker.postMessage({ size, distribution });
  } catch {
    finishBenchmark('Браузер не смог запустить фоновый замер.');
  }
});
benchmarkStop.addEventListener('click', () => {
  finishBenchmark('Замер остановлен.');
  benchmarkRun.focus();
});
benchmarkForm.addEventListener('input', () => {
  results.hidden = true;
  benchmarkStatus.textContent = '';
});
metric.addEventListener('change', drawChart);

const tabs = [...document.querySelectorAll('[role="tab"]')];
function selectTab(selected) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
    byId(tab.getAttribute('aria-controls')).hidden = !active;
  }
  if (selected.id === 'tab-compare') player.pause();
}

for (const tab of tabs) {
  tab.addEventListener('click', () => selectTab(tab));
  tab.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    let selected = tabs[1 - tabs.indexOf(tab)];
    if (event.key === 'Home') selected = tabs[0];
    if (event.key === 'End') selected = tabs.at(-1);
    selectTab(selected);
    selected.focus();
  });
}

updateSpeed();
newArray();

