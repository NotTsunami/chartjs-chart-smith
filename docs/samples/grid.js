// The impedance of a series RLC circuit of 25 Ω from 50 to 150 MHz, on a grid of fewer
// circles, as many charts draw: its circles and arcs are the values listed rather than
// the default ones. The impedance follows the circle of resistance 0.5.
const L = 500e-9; // H
const C = 5.066e-12; // F, for a resonance at 100 MHz
const frequencies = Array.from({length: 201}, (_, i) => 50 + i * 0.5); // MHz
const round = (value) => Math.round(value * 1000) / 1000;

export default {
  type: 'smith',
  data: {
    datasets: [{
      label: 'Series RLC, 25 Ω',
      data: frequencies.map((f) => {
        const w = 2 * Math.PI * f * 1e6;
        return {real: 0.5, imag: round((w * L - 1 / (w * C)) / 50)};
      }),
      pointRadius: 0
    }]
  },
  options: {
    interaction: {
      intersect: false
    },
    plugins: {
      tooltip: {
        callbacks: {
          title: (items) => `${frequencies[items[0].dataIndex]} MHz`
        }
      }
    },
    scales: {
      r: {
        ticks: {
          // For more circles, list more values, such as every 0.1 up to 2.
          rValues: [0, 0.2, 0.5, 1, 2, 5],
          // Each reactance is drawn on both sides of the real axis.
          xValues: [0.2, 0.5, 1, 2, 5]
        }
      }
    }
  }
};
