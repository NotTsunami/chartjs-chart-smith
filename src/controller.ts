import {DatasetController, type ChartMeta, type Element, type LineElement, type PointElement, type UpdateMode} from 'chart.js';
import {formatNumber} from 'chart.js/helpers';
import type SmithScale from './scale';
import type {SmithPoint} from './types';

const GAP: SmithPoint = {real: NaN, imag: NaN};

// A part of a complex value as a number: numeric strings are read, as the scales of
// Chart.js do, and a missing part is not a number rather than 0.
const toNumber = (value: unknown): number => (value === null || value === undefined || value === '' ? NaN : Number(value));

// The complex value of an item of the data, given as `{real, imag}` or `[real, imag]`.
// Anything else, such as null or a single number, is a gap.
function parseItem(item: unknown): SmithPoint {
  if (Array.isArray(item)) {
    return {real: toNumber(item[0]), imag: toNumber(item[1])};
  }
  if (item && typeof item === 'object') {
    const {real, imag} = item as {real?: unknown; imag?: unknown};
    return {real: toNumber(real), imag: toNumber(imag)};
  }
  return GAP;
}

function parseItems(data: unknown[], start: number, count: number): SmithPoint[] {
  const parsed = new Array<SmithPoint>(count);
  for (let i = 0; i < count; ++i) {
    parsed[i] = parseItem(data[start + i]);
  }
  return parsed;
}

// The line element of Chart.js, with the members the controller uses that are not in
// its typings, or not in those of Chart.js 3.
type SmithLine = LineElement & {
  _chart: unknown;
  _datasetIndex: number;
  _decimated: boolean;
  updateControlPoints(chartArea: unknown, indexAxis?: string): void;
};

// The elements are typed as Element, and the data as unknown, for the typings
// of both Chart.js 3 and 4: those of Chart.js 3 do not accept PointElement and
// LineElement as type arguments of DatasetController.

/**
 * Dataset controller for Smith charts.
 *
 * Each data point is a complex number, given as `{real, imag}` or `[real, imag]`, or
 * null for a gap: a normalized impedance, or a reflection coefficient with
 * `dataType: 'reflection'`.
 * Points are drawn with a PointElement and joined with a LineElement, like a
 * line chart, at the positions computed by the single 'smith' scale.
 */
export default class SmithController extends DatasetController<'smith', Element, Element, SmithPoint> {
  static id = 'smith';

  static defaults = {
    datasetElementType: 'line',
    dataElementType: 'point',
    indexAxis: 'r',
    showLine: true,
    dataType: 'impedance'
  };

  static overrides = {
    aspectRatio: 1,
    scales: {
      r: {
        type: 'smith'
      }
    }
  };

  // The resolved dataset options, set by Chart.js (not in its typings).
  declare options: {showLine: boolean; segment?: unknown; dataType: 'impedance' | 'reflection'};

  // Chart.js picks one of these three by the form of the first value it parses. Each
  // value is read by its own form instead, so that a dataset can start with a gap, a
  // null, and still have its other values drawn.
  override parseObjectData(_meta: ChartMeta, data: unknown[], start: number, count: number): SmithPoint[] {
    return parseItems(data, start, count);
  }

  override parseArrayData(_meta: ChartMeta, data: unknown[], start: number, count: number): SmithPoint[] {
    return parseItems(data, start, count);
  }

  override parsePrimitiveData(_meta: ChartMeta, data: unknown[], start: number, count: number): SmithPoint[] {
    return parseItems(data, start, count);
  }

  override getLabelAndValue(index: number): {label: string; value: string} {
    // Without parsing, getParsed returns the raw value, which can be a gap or an array.
    const {real, imag} = parseItem(this.getParsed(index));
    // In the locale of the chart, without the noise of floating point computations.
    const format = (value: number) => formatNumber(value, this.chart.options.locale as string, {maximumSignificantDigits: 4});
    return {
      label: '',
      // R + jX, or R - jX for a negative reactance, as in electrical engineering.
      value: format(real) + (imag < 0 ? ' - j' : ' + j') + format(Math.abs(imag))
    };
  }

  override update(mode: UpdateMode): void {
    const meta = this._cachedMeta;
    const line = meta.dataset as Element;
    const points = meta.data || [];
    // The chart and the dataset index give the segment options their context.
    const lineElement = line as unknown as SmithLine;

    lineElement._chart = this.chart;
    lineElement._datasetIndex = this.index;
    // Draw the line through every point. Straight lines otherwise take a fast path that
    // draws the points of a pixel column as one vertical line: right for a line chart,
    // whose x only increases, but a staircase where the curve of a smith chart runs
    // vertically. The flag only selects the path: the line element reads it nowhere else.
    lineElement._decimated = true;
    lineElement.points = points as unknown as PointElement[];

    if (mode !== 'resize') {
      const options = this.resolveDatasetElementOptions(mode);
      if (!this.options.showLine) {
        options.borderWidth = 0;
      }
      options.segment = this.options.segment;
      this.updateElement(line, undefined, {options}, mode);
    }

    this.updateElements(points, 0, points.length, mode);
  }

  override updateElements(points: Element[], start: number, count: number, mode: UpdateMode): void {
    const scale = this._cachedMeta.rScale as unknown as SmithScale;
    const reset = mode === 'reset';
    const reflection = this.options.dataType === 'reflection';

    for (let i = start; i < start + count; i++) {
      const point = points[i];
      // Without parsing, getParsed returns the raw value, which can be a gap or an array.
      const {real, imag} = parseItem(this.getParsed(i));
      const position = reflection ? scale.getReflectionPosition(real, imag) : scale.getPointPosition(real, imag);
      const x = reset ? scale.xCenter : position.x;
      const y = reset ? scale.yCenter : position.y;
      const options = this.resolveDataElementOptions(i, point.active ? 'active' : mode);

      this.updateElement(point, i, {
        x,
        y,
        // A gap, or a value with no place on the chart, such as an infinite reflection
        // coefficient.
        skip: !isFinite(position.x) || !isFinite(position.y),
        options
      }, mode);
    }
  }

  override draw(): void {
    // The control points of the curves between the points, for `tension`. The line does
    // not compute them when it is drawn: the line controller of Chart.js does it here,
    // and otherwise only the Filler plugin, when it is registered.
    const line = this._cachedMeta.dataset as unknown as SmithLine | undefined;
    if (line) {
      line.updateControlPoints(this.chart.chartArea, 'r');
    }
    super.draw();
  }
}
