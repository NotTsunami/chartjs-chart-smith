// The S11 of an antenna from 2 to 2.9 GHz, as a network analyzer gives it: reflection
// coefficients Γ, as [real, imag]. Computed here from a model of the antenna, a series
// RLC circuit of 45 Ω resonating at 2.45 GHz, on a 50 Ω line: Γ = (Z - 50) / (Z + 50).
const frequencies = Array.from({length: 181}, (_, i) => 2 + i * 0.005); // GHz
const s11 = frequencies.map((f) => {
  const w = 2 * Math.PI * f * 1e9;
  const x = w * 10e-9 - 1 / (w * 0.422e-12); // Ω
  const d = 95 * 95 + x * x;
  return [(x * x - 475) / d, (100 * x) / d];
});

// The conversion of the guide, from reflection coefficients to normalized impedances.
function toImpedance([re, im]) {
  const d = (1 - re) * (1 - re) + im * im;
  if (d === 0) {
    return {real: Infinity, imag: 0};
  }
  return {
    real: (1 - re * re - im * im) / d,
    imag: (2 * im) / d
  };
}

const round = ({real, imag}) => ({real: Math.round(real * 1000) / 1000, imag: Math.round(imag * 1000) / 1000});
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
      data: s11.map(toImpedance).map(round),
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
