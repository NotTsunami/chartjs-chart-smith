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
    }, {
      label: 'S11',
      dataType: 'reflection',
      data: [[0.2, 0.4], [0.1, -0.3]]
    }]
  },
  options: {
    scales: {
      r: {
        grid: {
          display: true,
          type: 'both',
          color: 'black',
          admittanceColor: 'rgba(0, 0, 255, 0.3)',
          admittanceLineWidth: (ctx) => (ctx.scale.width > 300 ? 1 : 0.5)
        },
        ticks: {
          font: {size: 10},
          rValues: [0, 0.5, 1, 2, 5],
          xValues: [0.5, 1, 2, 5],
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
const reflectionPosition: {x: number; y: number} = scale.getReflectionPosition(0.2, 0.4);
const dataset: ChartDataset<'smith'> = {data: [{real: 0, imag: 0}], rAxisID: 'r'};
export {position, reflectionPosition, dataset};

// @ts-expect-error a smith point needs both parts
const bad: ChartDataset<'smith'> = {data: [{real: 1}]};
export {bad};

// @ts-expect-error the data is impedances or reflection coefficients
const badType: ChartDataset<'smith'> = {dataType: 'admittance', data: []};
export {badType};

export const badGrid = new Chart(document.createElement('canvas'), {
  type: 'smith',
  data: {datasets: []},
  options: {
    scales: {
      r: {
        // @ts-expect-error the grid is of impedance, admittance or both
        grid: {type: 'z'}
      }
    }
  }
});
