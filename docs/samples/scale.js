// Loads measured at a single frequency, on a sparser grid labeled in ohms for a 50 Ω line
// rather than in normalized values.
const Z0 = 50; // Ω

export default {
  type: 'smith',
  data: {
    datasets: [{
      label: 'Loads',
      data: [
        {real: 0.5, imag: 0.5},
        {real: 1, imag: -0.4},
        {real: 2, imag: 1.2},
        {real: 0.3, imag: -1.5}
      ],
      showLine: false,
      pointRadius: 5
    }]
  },
  options: {
    scales: {
      r: {
        grid: {
          color: 'rgba(0, 0, 0, 0.2)',
          lineWidth: 0.5
        },
        ticks: {
          color: 'rgb(31, 111, 235)',
          font: {
            size: 10,
            style: 'italic'
          },
          padding: 8,
          rValues: [0, 0.2, 0.5, 1, 2, 5],
          xValues: [0.2, 0.5, 1, 2, 5],
          rCallback: (tick) => `${Math.round(tick * Z0)}`,
          xCallback: (tick) => `${tick < 0 ? '-' : ''}j${Math.round(Math.abs(tick * Z0))}`
        }
      }
    }
  }
};
