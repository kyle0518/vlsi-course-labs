# Test receipts and trace semantics

The default test command is `make check`. For a clean build, use a fresh checkout and the same arguments. GHDL compiles four source files, runs two independent testbench entities, and emits a standard VCD file with both clock phases.

| Check | Evidence |
| --- | --- |
| Cell rule | All 16 binary combinations, including the local fixed-point inputs. The reference vector is `0xA786`, indexed by address from its least significant bit. |
| Wide residue | Eleven integer-oracle fixtures exercise 0, exact multiples of 21, 31-/32-/64-bit boundaries and the all-ones value. For example, `0x8000000000000000 mod 21 = 8` and `0xFFFFFFFFFFFFFFFF mod 21 = 15`. |
| Comparator | Exhaustively check the 16³ input combinations, independent of the order of the minimum. |
| Transition and sampling | Compare all 192 post-edge ring states and enabled/held samples against a Python arbitrary-width arithmetic oracle, six seeds × 32 edges. |
| FSM and shifting window | Compare all 32 edges of each with an explicit cycle table and an independent three-value reference. |
| Private compatibility comparison | Separately compared 384 rewritten CA states with the matching screened original HDL (six seeds × 64 edges). That original code is not in this repository. GHDL synthesis elaboration also accepted all three RTL units; no board synthesis or hardware timing validation was performed. |
| Browser artifact | Exercise all three tabs, arrows, range and play controls, the ring wrap, phase durations, and exact downloadable CSV bytes at 320, 390 and 1280 px. |

Each CSV begins at edge 0: a seed load, reset, or both. A row records signal values **after** the rising edge. In `ring.csv`, `valid=1` specifically means the `residue` field was captured from the ring state **before** that edge. When `valid=0`, `residue` is held unless a seed-load edge clears it. The case study deliberately keeps the enable low every fourth edge offset by two so the hold is visible. Both CSV and browser trace data come from the same GHDL run; the Python model checks them and does not generate fallback values.

The testbench uses a 10 ns ideal simulation clock and samples after delta cycles. The browser timeline is discrete. Neither the visual line segments nor the VCD establish electrical timing, area, power, entropy, or suitability for a particular board.

The root site build includes only the four authored web assets, three validated CSV files and one generated data script. The downloadable CSVs and waveform are synthetic results; no coursework PDFs, capture hardware, compiled FPGA images or external datasets are involved.
