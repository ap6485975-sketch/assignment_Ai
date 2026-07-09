/**
 * Chart Component - Offline SVG chart renderer.
 * Renders bar and donut charts without any third-party library dependencies.
 */
const Chart = (() => {

  const COLORS = [
    '#3B82F6', '#6366F1', '#10B981', '#F59E0B',
    '#EF4444', '#8B5CF6', '#06B6D4', '#F97316'
  ];

  /**
   * Renders a bar chart into a target SVG element.
   * @param {SVGElement} svgEl - Target SVG element.
   * @param {Array<{label:string, value:number, color?:string}>} data - Chart data points.
   * @param {Object} [options={}] - Chart options.
   * @param {number} [options.height=180] - Chart height.
   */
  function renderBar(svgEl, data, options = {}) {
    const { height = 180 } = options;
    svgEl.innerHTML = '';

    if (!data || data.length === 0) {
      svgEl.innerHTML = `<text x="50%" y="50%" text-anchor="middle" fill="var(--text-muted)" font-size="12">No data available</text>`;
      return;
    }

    const svgWidth = svgEl.clientWidth || 400;
    const padding = { top: 16, right: 16, bottom: 32, left: 40 };
    const chartW = svgWidth - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    svgEl.setAttribute('viewBox', `0 0 ${svgWidth} ${height}`);

    const maxVal = Math.max(...data.map(d => d.value), 1);
    const barWidth = Math.max(10, (chartW / data.length) * 0.6);
    const barGap = chartW / data.length;

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('transform', `translate(${padding.left}, ${padding.top})`);
    svgEl.appendChild(g);

    // Y-axis grid lines
    [0, 0.25, 0.5, 0.75, 1].forEach(ratio => {
      const y = chartH * (1 - ratio);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', 0);
      line.setAttribute('x2', chartW);
      line.setAttribute('y1', y);
      line.setAttribute('y2', y);
      line.setAttribute('stroke', 'var(--border-color)');
      line.setAttribute('stroke-width', '1');
      g.appendChild(line);

      const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      label.setAttribute('x', -8);
      label.setAttribute('y', y + 4);
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('fill', 'var(--text-muted)');
      label.setAttribute('font-size', '10');
      label.textContent = Math.round(maxVal * ratio);
      g.appendChild(label);
    });

    // Bars
    data.forEach((d, i) => {
      const barH = (d.value / maxVal) * chartH;
      const x = i * barGap + (barGap - barWidth) / 2;
      const y = chartH - barH;
      const color = d.color || COLORS[i % COLORS.length];

      // Bar rect with rounded top corners
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', x);
      rect.setAttribute('y', y);
      rect.setAttribute('width', barWidth);
      rect.setAttribute('height', Math.max(barH, 2));
      rect.setAttribute('fill', color);
      rect.setAttribute('rx', '4');
      rect.setAttribute('ry', '4');
      rect.setAttribute('opacity', '0.85');
      g.appendChild(rect);

      // Value label on top
      if (barH > 16) {
        const valueText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        valueText.setAttribute('x', x + barWidth / 2);
        valueText.setAttribute('y', y - 4);
        valueText.setAttribute('text-anchor', 'middle');
        valueText.setAttribute('fill', color);
        valueText.setAttribute('font-size', '10');
        valueText.setAttribute('font-weight', '600');
        valueText.textContent = d.value;
        g.appendChild(valueText);
      }

      // X-axis label
      const xLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      xLabel.setAttribute('x', x + barWidth / 2);
      xLabel.setAttribute('y', chartH + 16);
      xLabel.setAttribute('text-anchor', 'middle');
      xLabel.setAttribute('fill', 'var(--text-muted)');
      xLabel.setAttribute('font-size', '9');
      xLabel.textContent = (d.label || '').substring(0, 8);
      g.appendChild(xLabel);
    });
  }

  /**
   * Renders a donut chart into a container element.
   * @param {HTMLElement} containerEl - The container div element.
   * @param {Array<{label:string, value:number, color?:string}>} data - Chart data.
   * @param {string} [centerLabel=''] - Text displayed in the center of the donut.
   */
  function renderDonut(containerEl, data, centerLabel = '') {
    containerEl.innerHTML = '';

    if (!data || data.length === 0 || data.every(d => d.value === 0)) {
      containerEl.innerHTML = `<p style="font-size:12px;color:var(--text-muted);text-align:center;padding:24px;">No data available</p>`;
      return;
    }

    const size = 160;
    const cx = size / 2;
    const cy = size / 2;
    const r = 60;
    const strokeW = 22;
    const total = data.reduce((acc, d) => acc + d.value, 0);

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.style.flexShrink = '0';

    // Background ring
    const bgCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    bgCircle.setAttribute('cx', cx);
    bgCircle.setAttribute('cy', cy);
    bgCircle.setAttribute('r', r);
    bgCircle.setAttribute('fill', 'none');
    bgCircle.setAttribute('stroke', 'var(--border-color)');
    bgCircle.setAttribute('stroke-width', strokeW);
    svg.appendChild(bgCircle);

    const circumference = 2 * Math.PI * r;
    let offset = circumference * 0.25; // Start at top (12 o'clock)

    data.forEach((d, i) => {
      if (d.value === 0) return;
      const color = d.color || COLORS[i % COLORS.length];
      const dashLen = (d.value / total) * circumference;
      const dashGap = circumference - dashLen;

      const arc = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      arc.setAttribute('cx', cx);
      arc.setAttribute('cy', cy);
      arc.setAttribute('r', r);
      arc.setAttribute('fill', 'none');
      arc.setAttribute('stroke', color);
      arc.setAttribute('stroke-width', strokeW);
      arc.setAttribute('stroke-dasharray', `${dashLen} ${dashGap}`);
      arc.setAttribute('stroke-dashoffset', -offset + circumference * 0.25);
      arc.setAttribute('stroke-linecap', 'round');
      arc.setAttribute('transform', `rotate(-90, ${cx}, ${cy})`);
      svg.appendChild(arc);
      offset += dashLen;
    });

    // Center label
    const centerText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    centerText.setAttribute('x', cx);
    centerText.setAttribute('y', cy + 5);
    centerText.setAttribute('text-anchor', 'middle');
    centerText.setAttribute('fill', 'var(--text-main)');
    centerText.setAttribute('font-size', '20');
    centerText.setAttribute('font-weight', '700');
    centerText.textContent = centerLabel;
    svg.appendChild(centerText);

    // Legend wrapper
    const legend = document.createElement('div');
    legend.style.cssText = 'display:flex;flex-direction:column;justify-content:center;gap:10px;padding:8px 0;';
    data.forEach((d, i) => {
      const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
      const color = d.color || COLORS[i % COLORS.length];
      const item = document.createElement('div');
      item.style.cssText = 'display:flex;align-items:center;gap:8px;font-size:12px;';
      item.innerHTML = `
        <span style="width:10px;height:10px;border-radius:50%;background:${color};flex-shrink:0;"></span>
        <span style="color:var(--text-secondary);flex:1;">${d.label}</span>
        <span style="font-weight:600;color:var(--text-main);">${d.value} <span style="color:var(--text-muted);font-weight:400;">(${pct}%)</span></span>
      `;
      legend.appendChild(item);
    });

    const wrapper = document.createElement('div');
    wrapper.style.cssText = 'display:flex;align-items:center;gap:24px;';
    wrapper.appendChild(svg);
    wrapper.appendChild(legend);
    containerEl.appendChild(wrapper);
  }

  return { renderBar, renderDonut, COLORS };
})();

window.Chart = Chart;
