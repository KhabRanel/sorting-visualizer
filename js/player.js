/** Воспроизводит заранее записанные шаги и хранит состояние видимого массива. */
class TracePlayer {
  constructor(onUpdate) {
    this.onUpdate = onUpdate;
    this.speed = 15;
    this.playing = false;
  }

  load(input, steps) {
    this.input = input;
    this.steps = steps;
    this.maxValue = Math.max(1, ...input);
    this.reset();
  }

  reset() {
    this.pause();
    this.array = this.input.slice();
    this.sorted = new Uint8Array(this.array.length);
    this.stats = { comparisons: 0, swaps: 0, writes: 0 };
    this.position = 0;
    this.current = null;
    this.onUpdate();
  }

  get done() {
    return this.position === this.steps.length;
  }

  advance(count = 1) {
    const end = Math.min(this.steps.length, this.position + count);
    while (this.position < end) {
      const step = this.steps[this.position++];
      switch (step.type) {
        case 'compare':
          this.stats.comparisons++;
          break;
        case 'swap':
          this.array[step.i] = step.y;
          this.array[step.j] = step.x;
          this.stats.swaps++;
          break;
        case 'write':
          this.array[step.i] = step.value;
          this.stats.writes++;
          break;
        case 'sorted':
          this.sorted[step.i] = 1;
          break;
        case 'done':
          this.sorted.fill(1);
          break;
      }
      this.current = step;
    }
    if (this.done) this.pause();
    this.onUpdate();
  }

  play() {
    if (this.playing) return;
    if (this.done) this.reset();
    this.playing = true;
    this.lastTime = performance.now();
    this.accumulator = 1;
    this.frame = requestAnimationFrame(this.tick);
    this.onUpdate();
  }

  pause() {
    if (!this.playing) return;
    this.playing = false;
    cancelAnimationFrame(this.frame);
    this.onUpdate();
  }

  tick = (now) => {
    const elapsed = Math.min(100, now - this.lastTime);
    this.lastTime = now;
    this.accumulator += elapsed * this.speed / 1000;
    const steps = Math.floor(this.accumulator);
    if (steps > 0) {
      this.accumulator -= steps;
      this.advance(steps);
    }
    if (this.playing) this.frame = requestAnimationFrame(this.tick);
  };
}

if (typeof module === 'object') module.exports = TracePlayer;

