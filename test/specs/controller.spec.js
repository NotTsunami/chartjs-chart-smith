import {Chart} from 'chart.js';
import {SmithController} from '../../src/index.ts';
import {acquireChart, triggerMouseEvent} from 'chartjs-test-utils';


const DATA = [
  {real: 1, imag: 2},
  {real: 1, imag: 1},
  {real: 1, imag: -1}
];

function smithChart(dataset = {}, options = {}) {
  return acquireChart({
    type: 'smith',
    data: {
      datasets: [Object.assign({label: 'My Dataset', data: DATA}, dataset)]
    },
    options
  }, {canvas: {width: 400, height: 400}});
}

describe('Smith Controller', () => {
  it('should be registered', () => {
    expect(Chart.registry.getController('smith')).toBe(SmithController);
    expect(Chart.defaults.datasets.smith.indexAxis).toBe('r');
    expect(Chart.overrides.smith.aspectRatio).toBe(1);
  });

  it('should create a point per value and a line for the dataset', () => {
    const chart = smithChart();
    const meta = chart.getDatasetMeta(0);

    expect(meta.type).toBe('smith');
    expect(meta.controller).toBeInstanceOf(SmithController);
    expect(meta.data.length).toBe(3);
    expect(meta.dataset.points).toBe(meta.data);
  });

  it('should place the points with the scale', () => {
    const chart = smithChart();
    const scale = chart.scales.r;
    const points = chart.getDatasetMeta(0).data;

    DATA.forEach(({real, imag}, i) => {
      const {x, y} = scale.getPointPosition(real, imag);
      expect(points[i].x).toBeCloseTo(x, 5);
      expect(points[i].y).toBeCloseTo(y, 5);
      expect(points[i].skip).toBe(false);
    });
  });

  it('should place reflection coefficients with dataType: reflection', () => {
    const chart = smithChart({dataType: 'reflection', data: [[0, 0], [0.5, 0.5], [1, 0], [-0.3, -0.6]]});
    const scale = chart.scales.r;
    const points = chart.getDatasetMeta(0).data;

    expect(chart.getDatasetMeta(0).controller.options.dataType).toBe('reflection');
    [[0, 0], [0.5, 0.5], [1, 0], [-0.3, -0.6]].forEach(([real, imag], i) => {
      const {x, y} = scale.getReflectionPosition(real, imag);
      expect(points[i].x).toBeCloseTo(x, 5);
      expect(points[i].y).toBeCloseTo(y, 5);
      expect(points[i].skip).toBe(false);
    });
    // 0 is the center, and 1 the open circuit at the right end of the real axis.
    expect(points[0].x).toBeCloseTo(scale.xCenter, 5);
    expect(points[2].x).toBeCloseTo(scale.xCenter + scale.minDimension / 2, 5);
  });

  it('should place an impedance and its reflection coefficient at the same position', () => {
    const chart = acquireChart({
      type: 'smith',
      data: {
        datasets: [
          {label: 'Impedance', data: [{real: 2, imag: -1}]},
          {label: 'Reflection', dataType: 'reflection', data: [{real: 0.4, imag: -0.2}]}
        ]
      }
    }, {canvas: {width: 400, height: 400}});
    const impedance = chart.getDatasetMeta(0).data[0];
    const reflection = chart.getDatasetMeta(1).data[0];

    expect(chart.getDatasetMeta(0).controller.options.dataType).toBe('impedance');
    expect(reflection.x).toBeCloseTo(impedance.x, 5);
    expect(reflection.y).toBeCloseTo(impedance.y, 5);
  });

  it('should show the reflection coefficients as given', () => {
    const chart = smithChart({dataType: 'reflection', data: [[0.2, 0.4], [0.1, -0.3]]});
    const controller = chart.getDatasetMeta(0).controller;

    expect(controller.getLabelAndValue(0)).toEqual({label: '', value: '0.2 + j0.4'});
    expect(controller.getLabelAndValue(1)).toEqual({label: '', value: '0.1 - j0.3'});
  });

  it('should skip gaps in reflection coefficients', () => {
    const points = smithChart({dataType: 'reflection', data: [[0.2, 0.4], null, [0.1, -0.3]]}).getDatasetMeta(0).data;

    expect(points.map((point) => point.skip)).toEqual([false, true, false]);
  });

  it('should parse [real, imag] arrays', () => {
    const chart = smithChart({data: [[1, 2], [0.5, -1]]});
    const scale = chart.scales.r;
    const meta = chart.getDatasetMeta(0);

    expect(meta.controller.getParsed(1)).toEqual({real: 0.5, imag: -1});
    expect(meta.data[0].x).toBeCloseTo(scale.getPointPosition(1, 2).x, 5);
  });

  it('should use raw values when parsing is disabled', () => {
    const chart = smithChart({}, {parsing: false});
    const meta = chart.getDatasetMeta(0);

    expect(meta.controller.getParsed(0)).toBe(DATA[0]);
    expect(meta.data[2].y).toBeCloseTo(chart.scales.r.getPointPosition(1, -1).y, 5);
  });

  it('should skip values that are not complex numbers', () => {
    const chart = smithChart({data: [5, {real: 1, imag: 1}]});
    const points = chart.getDatasetMeta(0).data;

    expect(points[0].skip).toBe(true);
  });

  it('should skip null values as gaps', () => {
    [
      {data: [{real: 1, imag: 1}, null, {real: 1, imag: -1}]},
      {data: [[1, 1], null, [1, -1]]}
    ].forEach((dataset) => {
      const points = smithChart(dataset).getDatasetMeta(0).data;
      expect(points.map((point) => point.skip)).toEqual([false, true, false]);
    });

    const points = smithChart({data: [{real: 1, imag: 1}, null]}, {parsing: false}).getDatasetMeta(0).data;
    expect(points.map((point) => point.skip)).toEqual([false, true]);
  });

  it('should draw a dataset that starts with a gap', () => {
    [
      {data: [null, {real: 1, imag: 1}, {real: 1, imag: -1}]},
      {data: [null, [1, 1], [1, -1]]},
      {data: [undefined, [1, 1], [1, -1]]}
    ].forEach((dataset) => {
      const chart = smithChart(dataset);
      const points = chart.getDatasetMeta(0).data;
      const {x, y} = chart.scales.r.getPointPosition(1, -1);

      expect(points.map((point) => point.skip)).toEqual([true, false, false]);
      expect(points[2].x).toBeCloseTo(x, 5);
      expect(points[2].y).toBeCloseTo(y, 5);
    });
  });

  it('should parse each value by its own form', () => {
    const chart = smithChart({data: [{real: 1, imag: 2}, [1, 1], null, {real: 1, imag: -1}, [0.5, 0]]});
    const meta = chart.getDatasetMeta(0);

    expect(meta.data.map((point) => point.skip)).toEqual([false, false, true, false, false]);
    expect(meta.controller.getParsed(1)).toEqual({real: 1, imag: 1});
    expect(meta.controller.getParsed(4)).toEqual({real: 0.5, imag: 0});
  });

  it('should read numeric strings as numbers', () => {
    const chart = smithChart({data: [{real: '1', imag: '2'}, ['0.5', '-1']]});
    const scale = chart.scales.r;
    const meta = chart.getDatasetMeta(0);

    expect(meta.controller.getParsed(0)).toEqual({real: 1, imag: 2});
    expect(meta.controller.getParsed(1)).toEqual({real: 0.5, imag: -1});
    expect(meta.data[0].x).toBeCloseTo(scale.getPointPosition(1, 2).x, 5);
    expect(meta.data[0].y).toBeCloseTo(scale.getPointPosition(1, 2).y, 5);
    expect(meta.controller.getLabelAndValue(1)).toEqual({label: '', value: '0.5 - j1'});
  });

  it('should skip values with a missing part', () => {
    const points = smithChart({data: [{real: 1}, {real: null, imag: 1}, [1], {real: '', imag: 1}, {real: 1, imag: 1}]}).getDatasetMeta(0).data;

    expect(points.map((point) => point.skip)).toEqual([true, true, true, true, false]);
  });

  it('should place [real, imag] arrays when parsing is disabled', () => {
    const chart = smithChart({data: [[1, 2], null, [0.5, -1]]}, {parsing: false});
    const scale = chart.scales.r;
    const meta = chart.getDatasetMeta(0);

    expect(meta.data.map((point) => point.skip)).toEqual([false, true, false]);
    expect(meta.data[2].x).toBeCloseTo(scale.getPointPosition(0.5, -1).x, 5);
    expect(meta.data[2].y).toBeCloseTo(scale.getPointPosition(0.5, -1).y, 5);
    expect(meta.controller.getLabelAndValue(2)).toEqual({label: '', value: '0.5 - j1'});
  });

  it('should skip values that have no place on the chart', () => {
    const impedances = smithChart({data: [{real: Infinity, imag: 0}, {real: -1, imag: 0}, {real: 1, imag: 1}]}).getDatasetMeta(0).data;
    const reflections = smithChart({dataType: 'reflection', data: [[Infinity, 0], [0, -Infinity], [0.5, 0]]}).getDatasetMeta(0).data;

    // An infinite impedance is the open circuit, and -1 has an infinite reflection coefficient.
    expect(impedances.map((point) => point.skip)).toEqual([false, true, false]);
    expect(reflections.map((point) => point.skip)).toEqual([true, true, false]);
  });

  it('should draw the line through every point', () => {
    // A sweep along the circle of resistance 0.9, with many points per pixel where it
    // runs vertically: Chart.js would draw them as vertical lines, one per pixel column.
    const data = Array.from({length: 401}, (_, i) => ({real: 0.9, imag: -1 + i * 0.005}));

    [{}, {segment: {borderColor: (ctx) => (ctx.p0DataIndex < 200 ? 'red' : undefined)}}].forEach((dataset) => {
      const chart = smithChart({data, pointRadius: 0, ...dataset});
      const meta = chart.getDatasetMeta(0);
      const vertices = [];
      const record = (x, y) => vertices.push({x, y});
      // The line is drawn on the canvas, or in a path when it has a single style.
      [chart.ctx, Path2D.prototype].forEach((target) => {
        vi.spyOn(target, 'moveTo').mockImplementation(record);
        vi.spyOn(target, 'lineTo').mockImplementation(record);
      });
      meta.dataset.draw(chart.ctx, chart.chartArea, 0, data.length);
      vi.restoreAllMocks();

      const columns = new Set(meta.data.map((point) => Math.trunc(point.x)));
      expect(columns.size).toBeLessThan(data.length / 2);
      // Each style of the line starts again from the point where the previous one ends.
      const expected = meta.data.flatMap((point, i) => (dataset.segment && i === 200 ? [point, point] : [point])).map(({x, y}) => ({x, y}));
      expect(vertices).toEqual(expected);
    });
  });

  it('should curve the line with tension, without the Filler plugin', () => {
    // The plugin computes the control points of the curves of the lines it fills: a chart
    // that only registers what it uses, as the guide shows, does not have it.
    const filler = Chart.registry.plugins.get('filler');
    Chart.unregister(filler);

    try {
      const chart = smithChart({tension: 0.4});
      const points = chart.getDatasetMeta(0).data;
      const bezierCurveTo = vi.spyOn(Path2D.prototype, 'bezierCurveTo');

      chart.draw();

      expect(bezierCurveTo).toHaveBeenCalledTimes(points.length - 1);
      expect(bezierCurveTo.mock.calls.flat().every((value) => Number.isFinite(value))).toBe(true);
      expect(Number.isFinite(points[1].cp1x)).toBe(true);
      expect(Number.isFinite(points[1].cp2y)).toBe(true);
    } finally {
      Chart.register(filler);
    }
  });

  it('should resolve the point and line options', () => {
    const chart = smithChart({
      borderColor: 'rgb(1, 2, 3)',
      borderWidth: 4,
      pointRadius: 7,
      pointBackgroundColor: (ctx) => (ctx.dataIndex === 1 ? 'red' : 'blue'),
      pointStyle: 'cross'
    });
    const meta = chart.getDatasetMeta(0);

    expect(meta.dataset.options.borderColor).toBe('rgb(1, 2, 3)');
    expect(meta.dataset.options.borderWidth).toBe(4);
    expect(meta.data[0].options.radius).toBe(7);
    expect(meta.data[0].options.pointStyle).toBe('cross');
    expect(meta.data[0].options.backgroundColor).toBe('blue');
    expect(meta.data[1].options.backgroundColor).toBe('red');
  });

  it('should not draw the line when showLine is false', () => {
    const chart = smithChart({showLine: false, borderWidth: 4});

    expect(chart.getDatasetMeta(0).dataset.options.borderWidth).toBe(0);
  });

  it('should style the segments of the line with the segment options', () => {
    const contexts = [];
    const chart = smithChart({
      segment: {
        borderColor: (ctx) => {
          contexts.push(ctx);
          return ctx.p0DataIndex === 0 ? 'rgb(1, 2, 3)' : undefined;
        }
      }
    });
    const segments = chart.getDatasetMeta(0).dataset.segments;

    expect(segments[0].style.borderColor).toBe('rgb(1, 2, 3)');
    expect(contexts[0].chart).toBe(chart);
    expect(contexts[0].datasetIndex).toBe(0);
  });

  it('should move the points when the chart is resized', () => {
    const chart = smithChart();
    const point = chart.getDatasetMeta(0).data[1];
    const before = {x: point.x, y: point.y};

    chart.resize(200, 200);

    expect(point.x).toBeCloseTo(chart.scales.r.getPointPosition(1, 1).x, 5);
    expect(point.x).not.toBeCloseTo(before.x, 1);
  });

  it('should format the value as a complex number', () => {
    const chart = smithChart();
    const controller = chart.getDatasetMeta(0).controller;

    expect(controller.getLabelAndValue(0)).toEqual({label: '', value: '1 + j2'});
    expect(controller.getLabelAndValue(2)).toEqual({label: '', value: '1 - j1'});
  });

  it('should format the parts of the value in the locale of the chart', () => {
    const data = [{real: 0.1 + 0.2, imag: -1 / 3}, {real: 1234.5678, imag: 0.000123456}];
    const controller = smithChart({data}, {locale: 'en-US'}).getDatasetMeta(0).controller;
    const german = smithChart({data}, {locale: 'de-DE'}).getDatasetMeta(0).controller;

    // 4 significant digits, without the noise of floating point computations.
    expect(controller.getLabelAndValue(0)).toEqual({label: '', value: '0.3 - j0.3333'});
    expect(controller.getLabelAndValue(1)).toEqual({label: '', value: '1,235 + j0.0001235'});
    expect(german.getLabelAndValue(0)).toEqual({label: '', value: '0,3 - j0,3333'});
  });

  it('should show the value in the tooltip', async() => {
    const chart = smithChart({pointHitRadius: 10});
    const point = chart.getDatasetMeta(0).data[1];

    await triggerMouseEvent(chart, 'mousemove', point);

    const tooltip = chart.tooltip;
    expect(tooltip.title).toEqual([]);
    expect(tooltip.body.map((item) => item.lines)).toEqual([['My Dataset: 1 + j1']]);
  });
});
