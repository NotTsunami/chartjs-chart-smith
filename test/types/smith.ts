import {Chart, LineElement, PointElement, type ChartDataset} from 'chart.js';
import {SmithController, SmithScale} from 'chartjs-chart-smith';

Chart.register(SmithController, SmithScale, LineElement, PointElement);

const chart = new Chart(document.createElement('canvas'), {
  type: 'smith',
  data: {
    datasets: [{
      label: 'Objects',
      data: [{real: 1, imag: 1}, null, {real: 0.5, imag: -1}],
      pointRadius: 3,
      pointStyle: 'cross',
      borderColor: 'red',
      showLine: false
    }, {
      label: 'Arrays',
      data: [[1, 1], null, [0.5, -1]],
      spanGaps: true,
      segment: {
        borderColor: (ctx) => (ctx.p0DataIndex === 0 ? 'blue' : undefined)
      }
    }]
  },
  options: {
    scales: {
      r: {
        grid: {display: false, color: 'black'},
        ticks: {
          font: {size: 10},
          rCallback: (tick) => `${tick}`,
          xCallback(tick, index) {
            return this.minDimension > 100 ? `${tick}j` : String(index);
          }
        }
      }
    }
  }
});

const scale = chart.scales.r as SmithScale;
const position: {x: number; y: number} = scale.getPointPosition(1, 1);
const dataset: ChartDataset<'smith'> = {data: [{real: 0, imag: 0}], rAxisID: 'r'};
export {position, dataset};

// @ts-expect-error a smith point needs both parts
const bad: ChartDataset<'smith'> = {data: [{real: 1}]};
export {bad};
