// The S11 of an antenna from 2 to 2.9 GHz, as a network analyzer gives it: reflection
// coefficients Γ, as [real, imag]. Computed here from a model of the antenna, a series
// RLC circuit of 45 Ω resonating at 2.45 GHz, on a 50 Ω line: Γ = (Z - 50) / (Z + 50).
const frequencies = Array.from({length: 181}, (_, i) => 2 + i * 0.005); // GHz
const round = (value) => Math.round(value * 1000) / 1000;
const s11 = frequencies.map((f) => {
  const w = 2 * Math.PI * f * 1e9;
  const x = w * 10e-9 - 1 / (w * 0.422e-12); // Ω
  const d = 95 * 95 + x * x;
  return [round((x * x - 475) / d), round((100 * x) / d)];
});

const vswr = (i) => {
  const magnitude = Math.hypot(s11[i][0], s11[i][1]);
  return (1 + magnitude) / (1 - magnitude);
};
// The antenna is matched where VSWR < 2.
const matched = (i) => vswr(i) < 2;

export default {
  type: 'smith',
  data: {
    datasets: [{
      label: 'S11, 2 to 2.9 GHz',
      dataType: 'reflection',
      data: s11,
      pointRadius: 0,
      borderColor: 'rgb(54, 162, 235)',
      segment: {
        borderColor: (ctx) => (matched(ctx.p0DataIndex) && matched(ctx.p1DataIndex) ? 'rgb(40, 167, 69)' : undefined)
      }
    }]
  },
  options: {
    interaction: {
      intersect: false
    },
    plugins: {
      tooltip: {
        callbacks: {
          title: (items) => `${frequencies[items[0].dataIndex].toFixed(3)} GHz`,
          afterLabel: (item) => `VSWR ${vswr(item.dataIndex).toFixed(2)}`
        }
      }
    }
  }
};
