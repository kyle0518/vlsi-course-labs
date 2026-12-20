# VLSI Course Labs

**[Live Demo](https://kyle0518.github.io/vlsi-course-labs/)** · Replay actual GHDL waveforms in the browser.

Step through recorded clock edges from three small, runnable VHDL circuits: a 64-cell cellular automaton, a traffic-light controller, and a unique-minimum detector. The simulator is GHDL. The browser is a trace viewer, not an FPGA or an HDL compiler.

| Lab | What to try |
| --- | --- |
| **Cellular automaton** | Switch to **One at cell 63** and inspect cell 0. Step once to see the wraparound and the 0–20 output computed from the state before the edge. |
| **Traffic light** | Jump to edges 4, 5, 9 and 10. Observe the two distinct yellow phases and the return to green. |
| **Unique minimum** | Look at edge 2, where the oldest value wins, and edge 4, where a tie produces `000`. |

## Run it

Install [GHDL](https://ghdl.github.io/ghdl/getting.html) with VHDL-2008 support, Python 3.10+ and GNU Make. No hardware, FPGA tools, Python packages or browser-side dependencies are required. The tests were run with GHDL 6.1.0 (mcode).

```sh
make check       # analyze VHDL, run assertions, generate a VCD, and check CSVs
make serve       # build and serve the local trace viewer
```

Open [http://127.0.0.1:8080/](http://127.0.0.1:8080/). Press **Next**, move the edge slider, or play the 32-edge trace. Use **Download CSV** to save the recorded data for the selected lab. `make wave` produces `build/labs.vcd` for a standard waveform viewer such as GTKWave. If port 8080 is occupied, run `make serve PORT=8081`. Use `make check GHDL=/path/to/ghdl` for a portable GHDL installation.

## What is preserved

### 01 · Cellular automaton and bounded output

The 64 cells advance synchronously. For cell `i`, form a four-bit address in this order, from most significant to least significant: `s[i], s[i−1], s[i+2], s[i+1]`. Indices wrap modulo 64. The update is 1 at hexadecimal addresses `1, 2, 7, 8, 9, A, D, F` and 0 at the other binary addresses. Every input comes from the state before the edge.

The original default seed `A5A5A5A5A5A5A5A5` is included. At load, the circuit sets the ring to the seed and does not sample. After that, the ring advances every edge. When sampling is enabled, the bounded output latches `pre-edge ring mod 21` and the valid signal pulses. Otherwise the output is held. An explicit reload input and a valid flag make the load boundary observable.

The original bonus attempted to convert the full 64-bit state directly to a native VHDL integer before taking the modulus. That overflows for some valid states. The [new reducer](src/lab_math.vhd) consumes all 64 bits, keeping a residue in `0..20`. For each bit, double the residue, add the bit, and subtract 21 if needed. The temporary is always at most 41.

The automaton is **deterministic and not a cryptographic RNG**. All-zero and all-one seeds are fixed points; the trace viewer includes both as examples. Modulo reduction is not a proof of uniformity. No period, entropy, hardware throughput or area claim is made.

### 02 · Traffic-light controller

Two green phases, two red phases and two distinct yellow phases preserve the observed lamp order. After the reset edge, the cycle is four green intervals → one yellow → four red → one yellow. The new explicit synchronous reset exposes the controller's initial green state; the original power-up behavior corresponded to this state. Timing is in clock ticks, not seconds.

### 03 · Unique minimum and the sampled window

The combinational core takes three unsigned 4-bit values. It emits one of `100`, `010` or `001` for a unique minimum and `000` if two or three values tie for lowest. The sequential wrapper shifts one new value in per edge, starts with three zeros, and applies the same predicate to newest, middle and oldest.

## Verification and Pages

The HDL assertions cover all 16 neighborhood addresses, 11 wide remainder vectors (including the sign-bit and maximum unsigned states), and 4,096 minimum triples. A separate Python oracle compares 192 recorded automaton edges, 32 traffic edges and 32 sampled-window edges. [Verification notes](VERIFICATION.md) spell out the fixtures and limits.

```sh
make site        # produces only the static viewer and simulation CSVs in _site/
npm install --no-save --no-package-lock playwright@1.62.1
npx playwright install chromium
make browser     # optional: interaction tests at 320, 390 and 1280 px
```

Set `CHROMIUM_PATH=/path/to/chromium` for an existing browser. The [Pages workflow](.github/workflows/pages.yml) runs the simulations and browser tests. Only a manual dispatch on `main` can deploy the checked site. No site is needed to use the labs locally.

This is a behavioral reimplementation of selected coursework circuits with new tests and demo assets. It does not include the original assignment materials, student identifiers or vendor build products. The original project materials are available under the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE), a source-available license. See the license for what it covers.
