<script setup>
import basic from './samples/basic.js';
import reflection from './samples/reflection.js';
import scale from './samples/scale.js';
</script>

# Examples

## Frequency Sweep

The impedance of a series RLC circuit, a simple model of an antenna, from 50 to 150 MHz. As the frequency rises, the reactance goes from capacitive to inductive along a circle of constant resistance, and crosses the real axis at the resonance, 100 MHz. The tooltip shows the frequency of the nearest value.

<SmithChart :config="basic" />

<<< ./samples/basic.js

## Reflection Coefficients

The S11 of an antenna, given as reflection coefficients as a network analyzer measures it, and converted to normalized impedances as the [guide](./#from-reflection-coefficients) shows. The [`segment`](https://www.chartjs.org/docs/latest/charts/line.html#segment) options draw in green the band where the antenna is matched, with a VSWR under 2, and the tooltip shows the VSWR of each frequency.

<SmithChart :config="reflection" />

<<< ./samples/reflection.js

## Scale Styling

Loads measured at a single frequency, drawn as points without a line. The grid and the labels of the scale are styled, and the label callbacks show the values in ohms for a 50 Ω line rather than normalized.

<SmithChart :config="scale" />

<<< ./samples/scale.js
