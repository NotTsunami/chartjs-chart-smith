// A series RLC circuit, a simple model of an antenna, swept from 50 to 150 MHz:
// Z = R + j(2πfL - 1 / (2πfC)), normalized to the 50 Ω of the line.
const R = 73; // Ω, the radiation resistance of a half-wave dipole
const L = 500e-9; // H
const C = 5.066e-12; // F, for a resonance at 100 MHz
const Z0 = 50; // Ω

const frequencies = Array.from({length: 201}, (_, i) => 50 + i * 0.5); // MHz
const round = (value) => Math.round(value * 1000) / 1000;

export default {
  type: 'smith',
  data: {
    datasets: [{
      label: 'Series RLC, 50 to 150 MHz',
      data: frequencies.map((f) => {
        const w = 2 * Math.PI * f * 1e6;
        return {real: round(R / Z0), imag: round((w * L - 1 / (w * C)) / Z0)};
      }),
      // A sweep is drawn as a line, and its values shown on hover.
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
    }
  }
};
