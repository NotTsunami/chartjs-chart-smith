export default {
  type: 'smith',
  options: {
    elements: {
      point: {
        pointStyle: 'cross',
        radius: 10,
        hoverRadius: 10,
        borderColor: 'black'
      }
    }
  },
  data: {
    datasets: [{
      label: 'My Dataset',
      data: [
        {real: 1.0, imag: 2.0},
        {real: 1.0, imag: 1.0},
        {real: 1.0, imag: -1.0}
      ],
    }]
  }
};
