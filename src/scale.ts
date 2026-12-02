import {Scale, type FontSpec, type Tick} from 'chart.js';
import {toFont} from 'chart.js/helpers';
import type {SmithScaleArc, SmithPixelPosition as Point, SmithScaleOptions} from './types';

// `this.options` is a resolver: scriptable options come back already resolved
// for the scale's context, so the scale reads them as plain values.
interface ResolvedGrid {
  display: boolean;
  type: 'impedance' | 'admittance' | 'both';
  color: string;
  lineWidth: number;
  admittanceColor?: string;
  admittanceLineWidth?: number;
}

interface ResolvedTicks {
  display: boolean;
  color: string;
  font: Partial<FontSpec>;
  padding: number;
  rValues: number[];
  xValues: number[];
}

const R_VALUES = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.2, 1.4, 1.6, 1.8, 2.0, 3.0, 4.0, 5.0, 10.0, 20.0, 50.0];
const X_VALUES = [0.2, 0.4, 0.6, 0.8, 1.0, 2.0, 3.0, 4.0, 5.0, 10.0, 20.0, 50.0];

// Under this, a direction is along an axis: its labels do not reach the sides of the area.
const EPSILON = 1e-9;

// The values of a grid option: none when it is not a list, such as null.
const listOf = (values: unknown): number[] => (Array.isArray(values) ? values : []);

// The distinct values of a list, in increasing order.
const sortedValues = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);

// A grid arc or label of the admittance grid: the one of the impedance grid
// turned by half a turn around the center, as y = 1 / z turns Γ into -Γ.
const turn = (point: Point, xCenter: number, yCenter: number): Point => ({
  x: 2 * xCenter - point.x,
  y: 2 * yCenter - point.y
});

/**
 * The scale of a Smith chart: the constant resistance circles (real part) and
 * constant reactance arcs (imaginary part), with their labels.
 */
export default class SmithScale extends Scale<SmithScaleOptions> {
  static id = 'smith';

  static defaults = {
    display: true,
    position: 'chartArea',
    grid: {
      type: 'impedance'
    },
    ticks: {
      // The label callbacks are functions, not scriptable options. Declared here
      // rather than in `descriptors`, which Chart.js looks up by scale id, not type.
      _scriptable: (name: string) => name !== 'rCallback' && name !== 'xCallback' && name !== 'callback' && name !== 'backdropPadding',
      padding: 5,
      rValues: R_VALUES,
      xValues: X_VALUES,
      rCallback: (tick: number) => tick.toString(),
      // The reactances in the notation of electrical engineering: j0.5, -j0.5.
      xCallback: (tick: number) => (tick < 0 ? '-j' : 'j') + Math.abs(tick).toString()
    }
  };

  // Type-only declarations: class fields would be initialized after the
  // Chart.js constructor and are set by the layout methods below instead.
  declare xCenter: number;
  declare yCenter: number;
  declare minDimension: number;
  declare rTicks: number[];
  declare xTicks: number[];
  declare rLabels: string[];
  declare xLabels: string[];
  declare arcs: SmithScaleArc[];
  declare admittanceArcs: SmithScaleArc[];
  declare rLabelPoints: Point[];
  declare xLabelPoints: (Point | null)[];

  override setDimensions(): void {
    this.height = this.maxHeight;
    this.width = this.maxWidth;
    this.xCenter = this.left + Math.round(this.width / 2);
    this.yCenter = this.top + Math.round(this.height / 2);

    this.paddingLeft = 0;
    this.paddingTop = 0;
    this.paddingRight = 0;
    this.paddingBottom = 0;
  }

  // The scale has no data limits: the ticks are fixed.
  override determineDataLimits(): void {}

  override buildTicks(): Tick[] {
    const {rValues, xValues} = this.options.ticks as unknown as ResolvedTicks;

    // Resistances from 0, and reactances drawn on both sides of the real axis.
    this.rTicks = sortedValues(listOf(rValues).filter((r) => isFinite(r) && r >= 0));
    const xs = sortedValues(listOf(xValues).filter((x) => isFinite(x) && x !== 0).map(Math.abs));
    this.xTicks = [...xs.map((x) => -x).reverse(), 0, ...xs];

    // The core scale handles no ticks: they are drawn by this scale.
    return [];
  }

  override generateTickLabels(): void {
    const tickOpts = this.options.ticks;
    this.rLabels = this.rTicks.map((tick, index, ticks) => tickOpts.rCallback.call(this, tick, index, ticks));
    this.xLabels = this.xTicks.map((tick, index, ticks) => tickOpts.xCallback.call(this, tick, index, ticks));
  }

  // The labels follow the circles: there is no rotation to calculate.
  override calculateLabelRotation(): void {}

  override fit(): void {
    const tickOpts = this.options.ticks as unknown as ResolvedTicks;
    // The labels follow the impedance grid, or the admittance grid when it is the only one.
    const admittanceLabels = (this.options.grid as unknown as ResolvedGrid).type === 'admittance';
    this.xCenter = (this.left + this.right) / 2;
    this.yCenter = (this.top + this.bottom) / 2;

    this.minDimension = 2 * this.fitRadius(tickOpts);

    // Store data about the arcs that we will draw
    this.arcs = [];
    this.rLabelPoints = [];
    this.xLabelPoints = [];

    // On the unit circle of the reflection coefficient, the circle of constant resistance r
    // has its center at (r / (1 + r), 0) and a radius of 1 / (1 + r), and the circle of
    // constant reactance x its center at (1, 1 / x) and a radius of 1 / |x|.
    //
    // The center point and radius will need to be scaled based on the size of the canvas
    this.rTicks.forEach((r) => {
      const radius = 1 / (1 + r) * (this.minDimension / 2); // scale for the min dimension
      const x = this.xCenter + ((r / (1 + r)) * (this.minDimension / 2));

      this.arcs.push({
        x,
        y: this.yCenter,
        r: radius,
        s: 0,
        e: 2 * Math.PI,
        cc: false
      });

      this.rLabelPoints.push({
        x: x - radius,
        y: this.yCenter
      });
    });

    this.xTicks.forEach((x) => {
      if (x !== 0) {
        const xRadius = (1 / Math.abs(x)) * (this.minDimension / 2);
        const xCoord = this.xCenter + (this.minDimension / 2); // far right side of the drawing area
        const yCoord = x > 0 ? this.yCenter - xRadius : this.yCenter + xRadius;

        // Ok, these circles are a pain. They need to only be drawn in the region that intersects the
        // resistance == 0 circle. This circle has a radius of 0.5 * this.minDimension and is centered
        // at (xCenter, yCenter). We will solve the intersection in polar coordinates and define the
        // center of our coordinate system as the center of the xCircle, ie (xCoord, yCoord)

        const r0 = Math.sqrt(Math.pow(xCoord - this.xCenter, 2) + Math.pow(yCoord - this.yCenter, 2));
        const phi0 = Math.atan2(this.yCenter - yCoord, this.xCenter - xCoord);

        // A circle with center location r0,phi0 with radius a is defined in polar coordinates by the equation
        // r = r0 * cos(phi - phi0) + sqrt(a^2 - ((r0^2) * sin^2(phi - phi0)))
        // Our xCircle is defined by r = xRadius because of where we defined the 0,0 point
        // Solving the intersection of these equations yields
        // phi = 0.5 * arccos((xRadius^2 - a^2) / (r0^2)) + phi0
        const arccos = Math.acos((Math.pow(xRadius, 2) - Math.pow(this.minDimension / 2, 2)) / Math.pow(r0, 2));
        const phi2 = ((x > 0 ? 0.5 : -0.5) * arccos) + phi0;
        const startAngle = x > 0 ? 0.5 * Math.PI : -0.5 * Math.PI;

        this.arcs.push({
          x: xCoord,
          y: yCoord,
          r: xRadius,
          s: startAngle,
          e: phi2,
          cc: x <= 0
        });

        this.xLabelPoints.push({
          x: xCoord + (Math.cos(phi2) * xRadius),
          y: yCoord + (Math.sin(phi2) * xRadius),
        });
      } else {
        this.xLabelPoints.push(null);
      }
    });

    // The admittance grid: the impedance grid turned by half a turn around the center.
    this.admittanceArcs = this.arcs.map((arc) => ({
      ...arc,
      ...turn(arc, this.xCenter, this.yCenter),
      s: arc.s + Math.PI,
      e: arc.e + Math.PI
    }));

    if (admittanceLabels) {
      this.rLabelPoints = this.rLabelPoints.map((pt) => turn(pt, this.xCenter, this.yCenter));
      this.xLabelPoints = this.xLabelPoints.map((pt) => pt && turn(pt, this.xCenter, this.yCenter));
    }
  }

  /**
   * The radius of the chart: the largest one for which the chart and its labels, placed
   * as draw() does, stay in the area of the scale, around its center.
   */
  private fitRadius(tickOpts: ResolvedTicks): number {
    const halfWidth = (this.right - this.left) / 2;
    const halfHeight = (this.bottom - this.top) / 2;
    let radius = Math.min(halfWidth, halfHeight);

    if (tickOpts.display) {
      const {ctx} = this;
      const font = toFont(tickOpts.font);
      // Half the height of a line of text, on each side of its middle.
      const across = font.lineHeight / 2;

      ctx.save();
      ctx.font = font.string;
      ctx.textAlign = 'left';

      // The label of a reactance arc starts where the arc meets the outer circle, in the
      // direction (cos, sin) from the center, and is written outwards along it. Its far
      // corners are at (radius + length) * (cos, sin) ± across * (-sin, cos): they are in
      // the area when
      //   (radius + length) * |cos| + across * |sin| <= halfWidth
      //   (radius + length) * |sin| + across * |cos| <= halfHeight
      // which bounds the radius. The labels of the admittance grid are at half a turn:
      // the same bounds.
      this.xTicks.forEach((x, index) => {
        if (x !== 0) {
          // The reflection coefficient of the reactance jx: (x² - 1 + 2jx) / (x² + 1).
          const cos = Math.abs(((x * x) - 1) / ((x * x) + 1));
          const sin = Math.abs((2 * x) / ((x * x) + 1));
          // To the far end of the ink of the text, which can overhang its width, as in
          // italics, at its end on the right of the chart and its start on the left.
          const text = ctx.measureText(this.xLabels[index]);
          const length = tickOpts.padding + Math.max(text.width, text.actualBoundingBoxRight || 0, text.width + (text.actualBoundingBoxLeft || 0));

          if (cos > EPSILON) {
            radius = Math.min(radius, ((halfWidth - (across * sin)) / cos) - length);
          }
          if (sin > EPSILON) {
            radius = Math.min(radius, ((halfHeight - (across * cos)) / sin) - length);
          }
        }
      });

      // The label of a resistance circle is centered where the circle meets the real
      // axis, at (r - 1) / (r + 1) of the radius, and written upwards: half a line of
      // text on each side of that point. Only the 0 of the outer circle can reach the
      // side of the area.
      this.rTicks.forEach((r) => {
        const position = Math.abs((r - 1) / (r + 1));

        if (position > EPSILON) {
          radius = Math.min(radius, (halfWidth - across) / position);
        }
      });

      ctx.restore();
    }

    // No chart rather than a negative radius, when the area is too small for the labels.
    return Math.max(radius, 0);
  }

  override draw(): void {
    const {ctx, options} = this;
    const grid = options.grid as unknown as ResolvedGrid;
    const tickOpts = options.ticks as unknown as ResolvedTicks;

    // Nothing when hidden, or when the area is too small for a chart.
    if (!options.display || !(this.minDimension > 0)) {
      return;
    }

    ctx.save();
    ctx.strokeStyle = grid.color;
    ctx.lineWidth = grid.lineWidth;

    if (grid.display) {
      this.drawGridLines(grid);
    } else {
      this.drawOuterCircle();
    }

    if (tickOpts.display) {
      ctx.font = toFont(tickOpts.font).string;
      ctx.fillStyle = tickOpts.color;
      ctx.textBaseline = 'middle';

      this.rLabels.forEach((rLabel, index) => {
        const pt = this.rLabelPoints[index];

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(-0.5 * Math.PI);
        ctx.textAlign = 'center';
        ctx.fillText(rLabel, 0, 0);
        ctx.restore();
      });

      this.xLabels.forEach((xLabel, index) => {
        const pt = this.xLabelPoints[index];

        if (pt) {
          let align: CanvasTextAlign = 'left';
          let ang = Math.atan2(pt.y - this.yCenter, pt.x - this.xCenter);
          let textPadding = tickOpts.padding;

          if (pt.x < this.xCenter) {
            ang += Math.PI;
            align = 'right';
            textPadding *= -1;
          }

          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(ang);
          ctx.textAlign = align;
          ctx.fillText(xLabel, textPadding, 0);
          ctx.restore();
        }
      });
    }

    ctx.restore();
  }

  private drawGridLines(grid: ResolvedGrid): void {
    const {ctx} = this;
    // The admittance grid under the impedance grid, each in its own style.
    const grids = [];
    if (grid.type !== 'impedance') {
      // The outer circle is the same in both grids: with both, it is drawn once, by
      // the impedance grid on top. The resistances are sorted, so it is their first.
      const shared = grid.type === 'both' && this.rTicks[0] === 0;
      grids.push({
        arcs: shared ? this.admittanceArcs.slice(1) : this.admittanceArcs,
        color: grid.admittanceColor ?? grid.color,
        lineWidth: grid.admittanceLineWidth ?? grid.lineWidth
      });
    }
    if (grid.type !== 'admittance') {
      grids.push({arcs: this.arcs, color: grid.color, lineWidth: grid.lineWidth});
    }

    grids.forEach(({arcs, color, lineWidth}) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      arcs.forEach((arc) => {
        ctx.beginPath();
        ctx.arc(arc.x, arc.y, arc.r, arc.s, arc.e, arc.cc);
        ctx.stroke();
      });
    });

    // The real axis, where the reactances and the susceptances are 0, in the style of the
    // grid on top.
    ctx.beginPath();
    ctx.moveTo(this.xCenter - (this.minDimension / 2), this.yCenter);
    ctx.lineTo(this.xCenter + (this.minDimension / 2), this.yCenter);
    ctx.stroke();

    // The outer circle, when it is not one of the grid circles.
    if (!this.rTicks.includes(0)) {
      this.drawOuterCircle();
    }
  }

  private drawOuterCircle(): void {
    const {ctx} = this;
    ctx.beginPath();
    ctx.arc(this.xCenter, this.yCenter, this.minDimension / 2, 0, 2 * Math.PI, false);
    ctx.stroke();
  }

  /**
   * Pixel position of the reflection coefficient `real + imag * i`: the center of the
   * chart for 0, its edge for a magnitude of 1.
   */
  getReflectionPosition(real: number, imag: number): Point {
    const radius = this.minDimension / 2;

    // Positive imaginary parts are in the upper half: canvas y goes down.
    return {
      x: this.xCenter + (real * radius),
      y: this.yCenter - (imag * radius)
    };
  }

  /**
   * Pixel position of the normalized impedance `real + imag * i`.
   */
  getPointPosition(real: number, imag: number): Point {
    // The point is the reflection coefficient Γ = (z - 1) / (z + 1) of z = real + imag * i,
    // on the unit circle scaled to the chart. Computed directly rather than as the
    // intersection of the resistance and reactance circles, which loses all precision
    // when the reactance circle gets huge, near the real axis.
    let gammaReal: number;
    let gammaImag: number;

    if (!isNaN(real) && !isNaN(imag) && (!isFinite(real) || !isFinite(imag))) {
      // An infinite impedance: the open circuit, Γ = 1.
      gammaReal = 1;
      gammaImag = 0;
    } else {
      const denominator = ((real + 1) * (real + 1)) + (imag * imag);
      gammaReal = ((real * real) + (imag * imag) - 1) / denominator;
      gammaImag = (2 * imag) / denominator;
    }

    return this.getReflectionPosition(gammaReal, gammaImag);
  }
}
