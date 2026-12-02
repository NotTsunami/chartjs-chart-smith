import {Chart} from 'chart.js';
import {SmithScale} from '../../src/index.ts';
import {acquireChart} from 'chartjs-test-utils';


function smithChart(options = {}, canvas = {width: 400, height: 400}) {
  return acquireChart({
    type: 'smith',
    data: {
      datasets: [{
        label: 'Dataset',
        data: [{real: 1, imag: 1}]
      }]
    },
    options
  }, {canvas});
}

// Draws the scale and records each stroke, with its style, and each arc.
function recordDraw(chart) {
  const scale = chart.scales.r;
  const ctx = chart.ctx;
  const strokes = [];
  const arcs = [];
  vi.spyOn(ctx, 'stroke').mockImplementation(function() {
    strokes.push({color: this.strokeStyle, lineWidth: this.lineWidth});
  });
  vi.spyOn(ctx, 'arc').mockImplementation((x, y, r, s, e, cc) => {
    arcs.push({x, y, r, s, e, cc});
  });
  scale.draw(chart.chartArea);
  vi.restoreAllMocks();
  return {strokes, arcs};
}

// Draws the scale and records the box, on the canvas, of the ink of each label.
function recordLabels(chart) {
  const ctx = chart.ctx;
  const labels = [];
  vi.spyOn(ctx, 'fillText').mockImplementation(function(text, x, y) {
    const matrix = this.getTransform();
    const metrics = this.measureText(text);
    const xs = [x - metrics.actualBoundingBoxLeft, x + metrics.actualBoundingBoxRight];
    const ys = [y - metrics.actualBoundingBoxAscent, y + metrics.actualBoundingBoxDescent];
    const corners = xs.flatMap((px) => ys.map((py) => ({
      x: matrix.a * px + matrix.c * py + matrix.e,
      y: matrix.b * px + matrix.d * py + matrix.f
    })));
    labels.push({
      text,
      left: Math.min(...corners.map((corner) => corner.x)),
      right: Math.max(...corners.map((corner) => corner.x)),
      top: Math.min(...corners.map((corner) => corner.y)),
      bottom: Math.max(...corners.map((corner) => corner.y))
    });
  });
  chart.scales.r.draw(chart.chartArea);
  vi.restoreAllMocks();
  return labels;
}

// The point at half a turn around the center of the scale.
const turned = (scale, point) => ({x: 2 * scale.xCenter - point.x, y: 2 * scale.yCenter - point.y});

describe('Smith Scale', () => {
  it('should be registered', () => {
    expect(Chart.registry.getScale('smith')).toBe(SmithScale);
    expect(Chart.defaults.scales.smith.position).toBe('chartArea');
  });

  it('should be the default scale of smith charts', () => {
    const chart = smithChart();
    const scale = chart.scales.r;

    expect(scale).toBeInstanceOf(SmithScale);
    expect(scale.axis).toBe('r');
    expect(chart.getDatasetMeta(0).rScale).toBe(scale);
  });

  it('should get the correct value for points', () => {
    const scale = smithChart().scales.r;

    // A 200px wide chart centered on (200, 200)
    scale.xCenter = 200;
    scale.yCenter = 200;
    scale.minDimension = 200;

    expect(scale.getPointPosition(1, 0)).toEqual({x: 200, y: 200});
    expect(scale.getPointPosition(0, 0)).toEqual({x: 100, y: 200});
    expect(scale.getPointPosition(0, -1)).toEqual({x: 200, y: 300});
    expect(scale.getPointPosition(1, -1)).toEqual({x: 220, y: 240});
    expect(scale.getPointPosition(0, 1).x).toBe(200);
    expect(scale.getPointPosition(0, 1).y).toBeCloseTo(100, 10);
    expect(scale.getPointPosition(1, 1)).toEqual({x: 220, y: 160});
    expect(scale.getPointPosition(1000, 0).x).toBeCloseTo(299.8002, 4);
    expect(scale.getPointPosition(1000, 0).y).toBe(200);
  });

  it('should place points at the reflection coefficient of their impedance', () => {
    const scale = smithChart().scales.r;
    scale.xCenter = 200;
    scale.yCenter = 200;
    scale.minDimension = 200;

    // Γ = (z - 1) / (z + 1), with the positive reactances above the real axis.
    [0, 0.2, 1, 3, 50].forEach((real) => {
      [-20, -1, -0.3, 1e-12, 1e-9, 1e-7, 0.5, 2, 100].forEach((imag) => {
        const denominator = Math.pow(real + 1, 2) + Math.pow(imag, 2);
        const position = scale.getPointPosition(real, imag);
        expect(position.x).toBeCloseTo(200 + (100 * (Math.pow(real, 2) + Math.pow(imag, 2) - 1) / denominator), 6);
        expect(position.y).toBeCloseTo(200 - (100 * 2 * imag / denominator), 6);
      });
    });
  });

  it('should place infinite impedances at the open circuit', () => {
    const scale = smithChart().scales.r;
    scale.xCenter = 200;
    scale.yCenter = 200;
    scale.minDimension = 200;

    expect(scale.getPointPosition(Infinity, 0)).toEqual({x: 300, y: 200});
    expect(scale.getPointPosition(Infinity, -3)).toEqual({x: 300, y: 200});
    expect(scale.getPointPosition(2, Infinity)).toEqual({x: 300, y: 200});
    expect(scale.getPointPosition(NaN, 1).x).toBeNaN();
    expect(scale.getPointPosition(Infinity, NaN).x).toBeNaN();
  });

  it('should center the chart in the chart area', () => {
    const chart = smithChart();
    const scale = chart.scales.r;
    const area = chart.chartArea;

    expect(scale.xCenter).toBeCloseTo((area.left + area.right) / 2, 5);
    expect(scale.yCenter).toBeCloseTo((area.top + area.bottom) / 2, 5);
    expect(scale.minDimension).toBeGreaterThan(0);
    expect(scale.minDimension).toBeLessThanOrEqual(Math.min(area.right - area.left, area.bottom - area.top));
  });

  it('should reserve room for the labels', () => {
    const withLabels = smithChart().scales.r;
    const withoutLabels = smithChart({scales: {r: {ticks: {display: false}}}}).scales.r;

    expect(withLabels.minDimension).toBeLessThan(withoutLabels.minDimension);
    expect(withoutLabels.paddingLeft + withoutLabels.paddingRight + withoutLabels.paddingTop + withoutLabels.paddingBottom).toBe(0);
  });

  it('should generate the labels with the default callbacks', () => {
    const scale = smithChart().scales.r;

    expect(scale.rLabels.length).toBe(scale.rTicks.length);
    expect(scale.xLabels.length).toBe(scale.xTicks.length);
    expect(scale.rLabels.slice(0, 3)).toEqual(['0', '0.1', '0.2']);
    expect(scale.xLabels.slice(-2)).toEqual(['j20', 'j50']);
    expect(scale.xLabels.slice(0, 2)).toEqual(['-j50', '-j20']);
  });

  it('should call the label callbacks as callbacks, not as scriptable options', () => {
    const rCallback = vi.fn((tick) => 'r' + tick);
    const xCallback = vi.fn((tick, index) => 'x' + index);
    const scale = smithChart({
      scales: {
        r: {
          ticks: {rCallback, xCallback}
        }
      }
    }).scales.r;

    expect(scale.rLabels[1]).toBe('r0.1');
    expect(scale.xLabels[2]).toBe('x2');
    expect(rCallback).toHaveBeenCalledWith(0.1, 1, scale.rTicks);
    expect(rCallback.mock.contexts[0]).toBe(scale);
  });

  it('should use the font, color and grid options', () => {
    const chart = smithChart({
      scales: {
        r: {
          grid: {color: 'rgb(255, 0, 0)', lineWidth: 3},
          ticks: {color: 'rgb(0, 0, 255)', font: {size: 20}}
        }
      }
    });
    const scale = chart.scales.r;

    expect(scale.options.grid.color).toBe('rgb(255, 0, 0)');
    expect(scale.options.grid.lineWidth).toBe(3);
    expect(scale.options.ticks.color).toBe('rgb(0, 0, 255)');
    expect(scale.options.ticks.font.size).toBe(20);

    const ctx = chart.ctx;
    const strokeStyles = [];
    const fillStyles = [];
    const stroke = ctx.stroke;
    const fillText = ctx.fillText;
    ctx.stroke = function(...args) {
      strokeStyles.push([this.strokeStyle, this.lineWidth]);
      return stroke.apply(this, args);
    };
    ctx.fillText = function(...args) {
      fillStyles.push([this.fillStyle, this.font]);
      return fillText.apply(this, args);
    };
    scale.draw(chart.chartArea);
    ctx.stroke = stroke;
    ctx.fillText = fillText;

    // the horizontal line, the r circles and the x arcs
    expect(strokeStyles.length).toBe(1 + scale.rTicks.length + scale.xTicks.length - 1);
    expect(strokeStyles.every(([color, width]) => color === '#ff0000' && width === 3)).toBe(true);
    // the r and x labels, but not the x === 0 one
    expect(fillStyles.length).toBe(scale.rLabels.length + scale.xLabels.length - 1);
    expect(fillStyles.every(([color, font]) => color === '#0000ff' && font.includes('20px'))).toBe(true);
  });

  it('should draw the default grid values', () => {
    const scale = smithChart().scales.r;

    expect(scale.rTicks).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.4, 1.6, 1.8, 2, 3, 4, 5, 10, 20, 50]);
    expect(scale.xTicks).toEqual([
      -50, -20, -10, -5, -4, -3, -2, -1, -0.8, -0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8, 1, 2, 3, 4, 5, 10, 20, 50
    ]);
  });

  it('should draw the grid values given', () => {
    const scale = smithChart({scales: {r: {ticks: {rValues: [0, 0.5, 1, 2], xValues: [1, 0.5, 2]}}}}).scales.r;

    expect(scale.rTicks).toEqual([0, 0.5, 1, 2]);
    // each reactance on both sides of the real axis
    expect(scale.xTicks).toEqual([-2, -1, -0.5, 0, 0.5, 1, 2]);
    expect(scale.rLabels).toEqual(['0', '0.5', '1', '2']);
    expect(scale.xLabels).toEqual(['-j2', '-j1', '-j0.5', 'j0', 'j0.5', 'j1', 'j2']);
    // the r circles and the x arcs, but no arc for x === 0
    expect(scale.arcs.length).toBe(4 + 6);
  });

  it('should ignore the grid values that cannot be drawn', () => {
    const scale = smithChart({scales: {r: {ticks: {rValues: [-1, NaN, Infinity, 1, 1], xValues: [0, -0.5, 0.5, NaN]}}}}).scales.r;

    expect(scale.rTicks).toEqual([1]);
    expect(scale.xTicks).toEqual([-0.5, 0, 0.5]);
  });

  it('should draw the outer circle when it is not one of the grid circles', () => {
    const chart = smithChart({scales: {r: {ticks: {rValues: [1, 2]}}}});
    const scale = chart.scales.r;
    const {arcs} = recordDraw(chart);
    const outer = arcs.filter((arc) => arc.x === scale.xCenter && arc.y === scale.yCenter && arc.r === scale.minDimension / 2);

    expect(outer.length).toBe(1);
  });

  it('should place the admittance grid at half a turn of the impedance grid', () => {
    const scale = smithChart({scales: {r: {grid: {type: 'both'}}}}).scales.r;

    expect(scale.admittanceArcs.length).toBe(scale.arcs.length);
    scale.arcs.forEach((arc, i) => {
      const admittanceArc = scale.admittanceArcs[i];
      const center = turned(scale, arc);
      expect(admittanceArc.x).toBeCloseTo(center.x, 9);
      expect(admittanceArc.y).toBeCloseTo(center.y, 9);
      expect(admittanceArc.r).toBe(arc.r);
      expect(admittanceArc.s).toBeCloseTo(arc.s + Math.PI, 9);
      expect(admittanceArc.e).toBeCloseTo(arc.e + Math.PI, 9);
      expect(admittanceArc.cc).toBe(arc.cc);
    });
  });

  it('should draw only the admittance grid, in its own style', () => {
    const chart = smithChart({
      scales: {r: {grid: {type: 'admittance', color: 'rgb(255, 0, 0)', admittanceColor: 'rgb(0, 128, 0)', admittanceLineWidth: 2}}}
    });
    const scale = chart.scales.r;
    const {strokes, arcs} = recordDraw(chart);

    expect(arcs).toEqual(scale.admittanceArcs);
    // the admittance arcs and the real axis
    expect(strokes.length).toBe(scale.admittanceArcs.length + 1);
    expect(strokes.every(({color, lineWidth}) => color === '#008000' && lineWidth === 2)).toBe(true);
  });

  it('should draw the admittance grid in the style of the impedance grid by default', () => {
    const chart = smithChart({scales: {r: {grid: {type: 'admittance', color: 'rgb(255, 0, 0)', lineWidth: 3}}}});
    const {strokes} = recordDraw(chart);

    expect(strokes.every(({color, lineWidth}) => color === '#ff0000' && lineWidth === 3)).toBe(true);
  });

  it('should draw both grids, the impedance grid on top', () => {
    const chart = smithChart({
      scales: {r: {grid: {type: 'both', color: 'rgb(255, 0, 0)', lineWidth: 1, admittanceColor: 'rgb(0, 128, 0)', admittanceLineWidth: 2}}}
    });
    const scale = chart.scales.r;
    const {strokes, arcs} = recordDraw(chart);
    const count = scale.arcs.length;

    // The outer circle, which the grids share, is drawn once, by the impedance grid.
    expect(arcs).toEqual([...scale.admittanceArcs.slice(1), ...scale.arcs]);
    // the admittance arcs, the impedance arcs, and the real axis in the style of the impedance grid
    expect(strokes.length).toBe(2 * count);
    expect(strokes.slice(0, count - 1).every(({color, lineWidth}) => color === '#008000' && lineWidth === 2)).toBe(true);
    expect(strokes.slice(count - 1).every(({color, lineWidth}) => color === '#ff0000' && lineWidth === 1)).toBe(true);
  });

  it('should draw all the arcs of both grids without the outer circle', () => {
    const chart = smithChart({scales: {r: {grid: {type: 'both'}, ticks: {rValues: [1, 2]}}}});
    const scale = chart.scales.r;
    const {arcs} = recordDraw(chart);
    const outer = {x: scale.xCenter, y: scale.yCenter, r: scale.minDimension / 2, s: 0, e: 2 * Math.PI, cc: false};

    // No circle is shared: both grids in full, and the outer circle on its own.
    expect(arcs).toEqual([...scale.admittanceArcs, ...scale.arcs, outer]);
  });

  it('should keep the labels in the area of the scale', () => {
    const ohms = (tick) => (tick < 0 ? '-j' : 'j') + Math.abs(tick * 50) + ' ohm';

    [
      {},
      {plugins: {legend: {display: false}}},
      {plugins: {legend: {position: 'right'}}},
      {scales: {r: {grid: {type: 'admittance'}}}},
      {scales: {r: {ticks: {font: {size: 20, style: 'italic'}, padding: 12}}}},
      {scales: {r: {ticks: {rValues: [0, 0.2, 0.5, 1, 2, 5], xValues: [0.2, 0.5, 1, 2, 5]}}}},
      // Long labels on one side of the chart only, and no reactance labels at all.
      {plugins: {legend: {display: false}}, scales: {r: {ticks: {xCallback: ohms}}}},
      {plugins: {legend: {display: false}}, scales: {r: {grid: {type: 'admittance'}, ticks: {xCallback: ohms}}}},
      {plugins: {legend: {display: false}}, scales: {r: {ticks: {xValues: []}}}}
    ].forEach((options) => {
      [{width: 400, height: 400}, {width: 600, height: 300}, {width: 250, height: 500}].forEach((canvas) => {
        const chart = smithChart(options, canvas);
        const {left, top, right, bottom} = chart.chartArea;
        const scale = chart.scales.r;
        const labels = recordLabels(chart);

        expect(scale.minDimension).toBeGreaterThan(0);
        expect(labels.length).toBe(scale.rLabels.length + scale.xLabels.length - 1);
        labels.forEach((label) => {
          expect(label.left, label.text).toBeGreaterThanOrEqual(left);
          expect(label.top, label.text).toBeGreaterThanOrEqual(top);
          expect(label.right, label.text).toBeLessThanOrEqual(right);
          expect(label.bottom, label.text).toBeLessThanOrEqual(bottom);
        });
      });
    });
  });

  it('should fill the area of the scale when the labels allow it', () => {
    const chart = smithChart({plugins: {legend: {display: false}}});
    const {left, top, right, bottom} = chart.chartArea;
    const scale = chart.scales.r;
    const labels = recordLabels(chart);
    // The room left between the labels and the sides of the area: one label reaches a side.
    const room = Math.min(...labels.map((label) => Math.min(label.left - left, label.top - top, right - label.right, bottom - label.bottom)));

    expect(room).toBeLessThan(2);
    // Without labels, the chart is as large as the area.
    expect(smithChart({plugins: {legend: {display: false}}, scales: {r: {ticks: {display: false}}}}).scales.r.minDimension).toBe(400);
    expect(scale.minDimension).toBeLessThan(400);
  });

  it('should draw nothing, rather than throw, when the area is too small', () => {
    [100, 60, 40, 20, 4].forEach((size) => {
      const chart = smithChart({}, {width: size, height: size});
      const scale = chart.scales.r;

      expect(scale.minDimension).toBeGreaterThanOrEqual(0);
      expect(() => chart.draw()).not.toThrow();
    });

    const chart = smithChart({plugins: {legend: {display: false}}}, {width: 30, height: 30});
    const arc = vi.spyOn(chart.ctx, 'arc');
    const fillText = vi.spyOn(chart.ctx, 'fillText');

    chart.scales.r.draw(chart.chartArea);

    expect(chart.scales.r.minDimension).toBe(0);
    expect(arc).not.toHaveBeenCalled();
    expect(fillText).not.toHaveBeenCalled();
  });

  it('should draw no grid values when they are not a list', () => {
    const chart = smithChart({scales: {r: {ticks: {rValues: null, xValues: null}}}});
    const scale = chart.scales.r;

    expect(scale.rTicks).toEqual([]);
    expect(scale.xTicks).toEqual([0]);
    expect(() => chart.draw()).not.toThrow();
  });

  it('should label the admittance grid when it is the only one', () => {
    const impedance = smithChart().scales.r;
    const admittance = smithChart({scales: {r: {grid: {type: 'admittance'}}}}).scales.r;
    const both = smithChart({scales: {r: {grid: {type: 'both'}}}}).scales.r;

    // The turned labels need as much room, on the opposite sides.
    expect(admittance.minDimension).toBeCloseTo(impedance.minDimension, 9);
    impedance.rLabelPoints.forEach((pt, i) => {
      const expected = turned(impedance, pt);
      expect(admittance.rLabelPoints[i].x).toBeCloseTo(expected.x, 9);
      expect(admittance.rLabelPoints[i].y).toBeCloseTo(expected.y, 9);
    });
    impedance.xLabelPoints.forEach((pt, i) => {
      if (pt) {
        const expected = turned(impedance, pt);
        expect(admittance.xLabelPoints[i].x).toBeCloseTo(expected.x, 9);
        expect(admittance.xLabelPoints[i].y).toBeCloseTo(expected.y, 9);
      } else {
        expect(admittance.xLabelPoints[i]).toBe(null);
      }
    });
    // With both grids, the labels stay on the impedance grid.
    expect(both.rLabelPoints).toEqual(impedance.rLabelPoints);
    expect(both.xLabelPoints).toEqual(impedance.xLabelPoints);
  });

  it('should place reflection coefficients on the chart', () => {
    const scale = smithChart().scales.r;
    scale.xCenter = 200;
    scale.yCenter = 200;
    scale.minDimension = 200;

    expect(scale.getReflectionPosition(0, 0)).toEqual({x: 200, y: 200});
    expect(scale.getReflectionPosition(1, 0)).toEqual({x: 300, y: 200});
    expect(scale.getReflectionPosition(0, 0.5)).toEqual({x: 200, y: 150});
    expect(scale.getReflectionPosition(-0.5, -0.5)).toEqual({x: 150, y: 250});
    // An impedance and its reflection coefficient, (z - 1) / (z + 1), are at the same position.
    const fromImpedance = scale.getPointPosition(2, -1);
    const fromReflection = scale.getReflectionPosition(0.4, -0.2);
    expect(fromImpedance.x).toBeCloseTo(fromReflection.x, 9);
    expect(fromImpedance.y).toBeCloseTo(fromReflection.y, 9);
  });

  it('should only draw the outer circle when the grid is hidden', () => {
    const chart = smithChart({scales: {r: {grid: {display: false}, ticks: {display: false}}}});
    const scale = chart.scales.r;
    const arc = vi.spyOn(chart.ctx, 'arc');
    const fillText = vi.spyOn(chart.ctx, 'fillText');

    scale.draw(chart.chartArea);

    expect(arc).toHaveBeenCalledTimes(1);
    expect(arc).toHaveBeenCalledWith(scale.xCenter, scale.yCenter, scale.minDimension / 2, 0, 2 * Math.PI, false);
    expect(fillText).not.toHaveBeenCalled();
  });

  it('should draw nothing when hidden', () => {
    const chart = smithChart({scales: {r: {display: false}}});
    const arc = vi.spyOn(chart.ctx, 'arc');
    const stroke = vi.spyOn(chart.ctx, 'stroke');

    chart.scales.r.draw(chart.chartArea);

    expect(arc).not.toHaveBeenCalled();
    expect(stroke).not.toHaveBeenCalled();
  });
});
