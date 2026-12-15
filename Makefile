GHDL ?= ghdl
PYTHON ?= python3
NODE ?= node
PORT ?= 8080
SOURCES = src/lab_math.vhd src/ca_rng64.vhd src/traffic_light.vhd src/min_window.vhd
BENCHES = tests/tb_checks.vhd tests/tb_trace.vhd
FLAGS = --std=08 --workdir=build/work

.PHONY: check wave site serve browser
check: build/analyzed
	$(GHDL) -r $(FLAGS) tb_checks --assert-level=error
	$(GHDL) -r $(FLAGS) tb_trace --assert-level=error --vcd=build/labs.vcd
	$(PYTHON) -B scripts/build_demo.py

build/analyzed: $(SOURCES) $(BENCHES)
	mkdir -p build/work
	$(GHDL) -a $(FLAGS) $(SOURCES) $(BENCHES)
	touch build/analyzed

wave: check
	@printf 'Waveform: build/labs.vcd\n'

site: check
	$(PYTHON) -B scripts/build_demo.py --output _site

serve: site
	$(PYTHON) -B -m http.server $(PORT) --bind 127.0.0.1 --directory _site

browser: site
	$(NODE) tests/browser.cjs
