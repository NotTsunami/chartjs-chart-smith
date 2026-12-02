# Smith Charts with Chart.js

## Installation

```bash
npm install chart.js chartjs-chart-smith
```

chartjs-chart-smith works with Chart.js 3.x and 4.x. Register the smith chart controller and scale, then create the chart by setting the `type` attribute to `'smith'`.

```js
import {Chart, LineElement, PointElement, Tooltip, Legend} from 'chart.js';
import {SmithController, SmithScale} from 'chartjs-chart-smith';

Chart.register(SmithController, SmithScale, LineElement, PointElement, Tooltip, Legend);

const mySmithChart = new Chart(ctx, {
  type: 'smith',
  data: dataObject
});
```

In a page without a bundler, include `chartjs-chart-smith.umd.min.js` after Chart.js: it registers itself.

### Data Representation

The smith chart can graph multiple datasets at once. The data for each dataset is in the form of complex numbers, given as `{real, imag}` objects or `[real, imag]` arrays. A `null` value leaves a gap in the line.

The values are normalized impedances, z = Z / Z0, where Z0 is the impedance of the line, such as 50 Ω: `{real: 1, imag: 0}` is the center of the chart. The tooltip shows them as `1 + j2`, with 4 significant digits in the [locale](https://www.chartjs.org/docs/latest/configuration/locale.html) of the chart: its `label` callback changes that.

```js
const smithChartData = {
  datasets: [{
    label: 'Dataset 1',
    data: [{
      real: 0,
      imag: 1
    }, {
      real: 1,
      imag: 1
    }]
  }, {
    label: 'Dataset 2',
    data: [[0.5, -1], [1, -1]]
  }]
};
```

#### Reflection Coefficients

Network analyzers and Touchstone files (`.s1p`, `.s2p`) give reflection coefficients Γ, such as S11, rather than impedances. With `dataType: 'reflection'`, the values of a dataset are reflection coefficients, drawn where they are on the chart: 0 at its center, and 1, the open circuit, at the right end of the real axis. The tooltip shows them as reflection coefficients, not as impedances. Datasets of both types can share a chart.

```js
const s11Data = {
  datasets: [{
    label: 'S11',
    dataType: 'reflection',
    data: [[0.2, 0.4], [0.1, -0.3], [-0.2, -0.5]]
  }]
};
```

The values are the real and imaginary parts of Γ, the `RI` format of a Touchstone file. Many files hold a magnitude and an angle in degrees instead (`MA`, the default format) or decibels and an angle (`DB`), which are converted first:

```js
// MA: a magnitude and an angle in degrees. For DB, the magnitude is 10 ** (dB / 20).
const fromPolar = (magnitude, degrees) => {
  const angle = degrees * Math.PI / 180;
  return [magnitude * Math.cos(angle), magnitude * Math.sin(angle)];
};
```

### Scale Configuration
The smith chart scale can be configured under `scales.r` in the options of the chart.

```js
const chart = new Chart(ctx, {
  type: 'smith',
  data: dataObject,
  options: {
    scales: {
      r: {
        display: true, // setting false will hide the scale
        grid: {
          // setting false will only draw the outer circle
          display: true,

          // the grid drawn: 'impedance', 'admittance' or 'both'
          type: 'impedance',

          // the color of the grid lines
          color: 'rgba(0, 0, 0, 0.1)',

          // thickness of grid lines
          lineWidth: 1,

          // the color and thickness of the lines of the admittance grid. Default: color and lineWidth
          admittanceColor: 'rgba(0, 0, 255, 0.2)',
          admittanceLineWidth: 1
        },
        ticks: {
          // setting false will hide the labels
          display: true,

          // The color of the scale label text
          color: 'black',

          // The font of the labels: family, size, style, weight and lineHeight
          font: {
            family: 'Helvetica',
            size: 12,
            style: 'normal'
          },

          // Distance in pixels between the reactance labels and the outer circle
          padding: 5,

          // The resistances of the grid circles
          rValues: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.4, 1.6, 1.8, 2, 3, 4, 5, 10, 20, 50],

          // The reactances of the grid arcs, each drawn on both sides of the real axis
          xValues: [0.2, 0.4, 0.6, 0.8, 1, 2, 3, 4, 5, 10, 20, 50],

          // Function used to convert the resistance (real) ticks to strings: 0.5.
          // Called with (tick, index, ticks). This is the default
          rCallback: (tick) => tick.toString(),

          // Function used to convert the reactance (imaginary) ticks to strings: j0.5, -j0.5.
          // Called with (tick, index, ticks). This is the default
          xCallback: (tick) => (tick < 0 ? '-j' : 'j') + Math.abs(tick)
        }
      }
    }
  }
});
```

#### Grid

The grid circles and arcs are the values of `ticks.rValues` and `ticks.xValues`, which give fewer or more of them than the default. A reactance is drawn on both sides of the real axis, as a positive and a negative one, and the outer circle is always drawn. The values are also those of the labels.

With `grid.type: 'admittance'`, the grid is the one of constant conductance and susceptance instead: the impedance grid turned by half a turn, as an admittance y = 1 / z is at -Γ. Its circles and arcs, and its labels, are the same values, read as conductances and susceptances. With `grid.type: 'both'`, as used to design matching networks, both grids are drawn, the impedance grid on top and labeled: `grid.admittanceColor` and `grid.admittanceLineWidth` tell them apart. The grid only changes what can be read from the chart: the values are placed the same way.

```js
const options = {
  scales: {
    r: {
      grid: {
        type: 'both',
        admittanceColor: 'rgba(0, 0, 255, 0.2)'
      },
      ticks: {
        rValues: [0, 0.2, 0.5, 1, 2, 5],
        xValues: [0.2, 0.5, 1, 2, 5]
      }
    }
  }
};
```

### Dataset Configuration

The datasets for smith charts support many of the same options as the line chart, including [`segment`](https://www.chartjs.org/docs/latest/charts/line.html#segment) styling with Chart.js 3.1 and later (3.5 for the `p0DataIndex` and `p1DataIndex` of its context), and `showLine: false` to only draw the points. The line goes straight from each value to the next: for curves between the values of a sparse dataset, use `tension`. Filling under the line (`fill`) and monotone cubic interpolation (`cubicInterpolationMode: 'monotone'`) are not supported: both follow the values along an axis, which the points of a smith chart do not have.

```js
const dataset = {
  // What the values are: 'impedance', or 'reflection' for reflection coefficients
  dataType: 'impedance',

  // Color of the legend box, and of the points without pointBackgroundColor
  backgroundColor: 'rgba(0, 0, 0, 0.1)',

  // Width of line
  borderWidth: 1,

  // Line color
  borderColor: 'rgba(0, 0, 0, 0.1)',

  // Line ending style
  borderCapStyle: 'butt',

  // Line dash style
  borderDash: [],

  // Dash offset. Used in conjunction with borderDash property
  borderDashOffset: 0,

  // Line join style
  borderJoinStyle: 'miter',

  // Draw the line across null values rather than leaving a gap
  spanGaps: false,

  // Point radius
  pointRadius: 3,

  // Point style (circle, cross, etc)
  pointStyle: 'circle',

  // Point fill color
  pointBackgroundColor: 'rgba(0, 0, 0, 0.1)',

  // Point stroke color
  pointBorderColor: 'rgba(0, 0, 0, 0.1)',

  // Point stroke width
  pointBorderWidth: 1,

  // Used for hit detection
  pointHitRadius: 3
};
```

## License

chartjs-chart-smith is available under the [MIT license](http://opensource.org/licenses/MIT).

## Bugs & issues

When reporting bugs or issues, if you could include a link to a simple [jsbin](http://jsbin.com) or similar demonstrating the issue, that would be really helpful.