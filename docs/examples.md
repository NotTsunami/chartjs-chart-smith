<script setup>
import minimal from './samples/minimal.js';
import basic from './samples/basic.js';
import reflection from './samples/reflection.js';
import grid from './samples/grid.js';
import scale from './samples/scale.js';
import admittance from './samples/admittance.js';
</script>

# Examples

## Basic

Three impedances, drawn as crosses and joined by a line: the [sample](https://github.com/chartjs/chartjs-chart-smith/blob/master/samples/smith.html) of the repository.

<SmithChart :config="minimal" />

<<< ./samples/minimal.js

## Frequency Sweep

The impedance of a series RLC circuit, a simple model of an antenna, from 50 to 150 MHz. As the frequency rises, the reactance goes from capacitive to inductive along a circle of constant resistance, and crosses the real axis at the resonance, 100 MHz. The tooltip shows the frequency of the nearest value.

<SmithChart :config="basic" />

<<< ./samples/basic.js

## Reflection Coefficients

The S11 of an antenna, given as reflection coefficients as a network analyzer measures it, with [`dataType: 'reflection'`](./#reflection-coefficients). The [`segment`](https://www.chartjs.org/docs/latest/charts/line.html#segment) options draw in green the band where the antenna is matched, with a VSWR under 2, and the tooltip shows the VSWR of each frequency.

<SmithChart :config="reflection" />

<<< ./samples/reflection.js

## Grid Circles

The circles and arcs of the grid are the values of [`ticks.rValues` and `ticks.xValues`](./#grid). This impedance, of a series RLC circuit of 25 Ω from 50 to 150 MHz, is drawn on fewer of them than the default, as many charts are, and follows the circle of resistance 0.5.

<SmithChart :config="grid" />

<<< ./samples/grid.js

## Scale Styling

Loads measured at a single frequency, drawn as points without a line. The scale draws [fewer grid circles](#grid-circles), styles its grid and labels, and its label callbacks show the values in ohms for a 50 Ω line rather than normalized.

<SmithChart :config="scale" />

<<< ./samples/scale.js

## Admittance Grid

An L network matching a load of 100 + j50 Ω to a 50 Ω line, on [both grids](./#grid). A shunt inductor moves the load along a circle of constant conductance, read on the admittance grid in blue, to the circle of resistance 1. A series capacitor then moves it along that circle, read on the impedance grid in red, to the center.

<SmithChart :config="admittance" />

<<< ./samples/admittance.js
