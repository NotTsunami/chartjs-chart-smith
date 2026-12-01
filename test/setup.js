// Setup of the specs: Chart.js with all its components, and the smith chart
// registered by the entry point of the UMD build, as in a page with script tags.
import {Chart, registerables} from 'chart.js';
import {setup} from 'chartjs-test-utils';
import '../src/index.umd.ts';

Chart.register(...registerables);

// The test utils of Chart.js: devicePixelRatio = 1, the matchers, and the
// release of the charts acquired by a spec after it.
setup({Chart});

// The colors plugin of Chart.js 4 would override the default colors.
if (Chart.defaults.plugins.colors) {
  Chart.defaults.plugins.colors.enabled = false;
}
