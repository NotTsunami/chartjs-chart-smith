// An L network matching a load of 100 + j50 Ω to a 50 Ω line, read on both grids. A shunt
// inductor moves the load along a circle of constant conductance, on the admittance grid,
// to the circle of resistance 1, and a series capacitor along it, on the impedance grid,
// to the center.
const steps = 50;
const range = (from, to) => Array.from({length: steps + 1}, (_, i) => from + ((to - from) * i) / steps);
const round = (value) => Math.round(value * 1000) / 1000;
// The normalized impedance of the normalized admittance g + jb.
const fromAdmittance = (g, b) => ({real: round(g / (g * g + b * b)), imag: round(-b / (g * g + b * b))});

// The load is at y = 0.4 - j0.2, on the circle of conductance 0.4, which meets the circle
// of resistance 1 at z = 1 + jx.
const x = Math.sqrt(1.5);

export default {
  type: 'smith',
  data: {
    datasets: [{
      label: 'Shunt inductor',
      data: range(-0.2, -0.4 * x).map((b) => fromAdmittance(0.4, b)),
      borderColor: 'rgb(54, 162, 235)',
      pointRadius: 0
    }, {
      label: 'Series capacitor',
      data: range(x, 0).map((imag) => ({real: 1, imag: round(imag)})),
      borderColor: 'rgb(255, 99, 132)',
      pointRadius: 0
    }, {
      label: 'Load and match',
      data: [{real: 2, imag: 1}, {real: 1, imag: 0}],
      borderColor: 'black',
      backgroundColor: 'black',
      showLine: false,
      pointRadius: 4
    }]
  },
  options: {
    interaction: {
      intersect: false
    },
    scales: {
      r: {
        grid: {
          type: 'both',
          color: 'rgba(255, 99, 132, 0.35)',
          admittanceColor: 'rgba(54, 162, 235, 0.35)'
        },
        ticks: {
          // With 0.4, the circle of conductance the shunt inductor follows.
          rValues: [0, 0.2, 0.4, 1, 2, 5],
          xValues: [0.2, 0.5, 1, 2, 5]
        }
      }
    }
  }
};
