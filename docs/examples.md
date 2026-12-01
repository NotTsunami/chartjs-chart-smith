<script setup>
import basic from './samples/basic.js';
</script>

# Examples

## Frequency Sweep

The impedance of a series RLC circuit, a simple model of an antenna, from 50 to 150 MHz. As the frequency rises, the reactance goes from capacitive to inductive along a circle of constant resistance, and crosses the real axis at the resonance, 100 MHz. The tooltip shows the frequency of the nearest value.

<SmithChart :config="basic" />

<<< ./samples/basic.js
