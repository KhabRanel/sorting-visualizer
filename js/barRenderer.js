/** Рисует массив на Canvas. Цвета совпадают с обозначениями под диаграммой. */
class BarRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    const style = getComputedStyle(canvas);
    this.font = `12px ${style.fontFamily}`;
    this.colors = {};
    for (const name of ['bar', 'bar-compare', 'bar-change', 'bar-sorted', 'axis', 'text-secondary']) {
      this.colors[name] = style.getPropertyValue(`--${name}`).trim();
    }

    this.observer = new ResizeObserver(() => {
      const { width, height } = canvas.getBoundingClientRect();
      if (!width || !height) return;
      this.width = width;
      this.height = height;
      const scale = window.devicePixelRatio || 1;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      this.context.setTransform(scale, 0, 0, scale, 0, 0);
      this.draw();
    });
    this.observer.observe(canvas);
  }

  render(player) {
    this.player = player;
    this.draw();
  }

  draw() {
    if (!this.player || !this.width) return;
    const { array, sorted, maxValue, current } = this.player;
    const { context: ctx, width, height, colors } = this;
    ctx.clearRect(0, 0, width, height);
    const slot = width / array.length;
    const gap = Math.min(5, slot * 0.2);
    const baseline = height - 13;
    const showValues = slot >= 22;

    ctx.font = this.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    for (const [i, value] of array.entries()) {
      const barHeight = Math.max(2, value / maxValue * (baseline - 20));
      const x = i * slot + gap / 2;
      const y = baseline - barHeight;
      const active = i === current?.i || i === current?.j;
      let color = sorted[i] ? colors['bar-sorted'] : colors.bar;
      if (active && current.type === 'compare') color = colors['bar-compare'];
      if (active && (current.type === 'swap' || current.type === 'write')) color = colors['bar-change'];

      ctx.fillStyle = color;
      ctx.fillRect(x, y, slot - gap, barHeight);
      if (showValues) {
        ctx.fillStyle = colors['text-secondary'];
        ctx.fillText(value, x + (slot - gap) / 2, y - 3);
      }

      // Маркер отличает активные столбцы даже при затруднённом восприятии цвета.
      if (active && (current.type === 'compare' || current.type === 'swap' || current.type === 'write')) {
        const center = x + (slot - gap) / 2;
        const half = Math.min(4, slot / 3);
        ctx.beginPath();
        ctx.moveTo(center, baseline + 3);
        ctx.lineTo(center + half, baseline + 9);
        ctx.lineTo(center - half, baseline + 9);
        ctx.closePath();
        if (current.type === 'compare') {
          ctx.strokeStyle = color;
          ctx.stroke();
        } else {
          ctx.fillStyle = color;
          ctx.fill();
        }
      }
    }

    ctx.fillStyle = colors.axis;
    ctx.fillRect(0, baseline, width, 1);
  }
}

