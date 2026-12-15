"""Validate GHDL CSVs against a plain-Python oracle and build an offline-ready site."""
import argparse
import csv
from hashlib import sha256
import json
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parent.parent
SOURCE_NAMES = ("index.html", "app.js", "style.css", "favicon.svg")
TRACE_NAMES = ("ring.csv", "traffic.csv", "minimum.csv")
SEEDS = ("A5A5A5A5A5A5A5A5", "0000000000000000", "0000000000000001",
         "8000000000000000", "FFFFFFFFFFFFFFFF", "0123456789ABCDEF")
SAMPLES = (6, 4, 9, 2, 2, 15, 7, 2, 10, 0, 14, 1, 3, 3, 6, 5)
PHASES = ("Green setup", "Green count", "Yellow toward red", "Red setup", "Red count", "Yellow toward green")
# Clock intervals after reset. Each triple is (lamp mask, state number, tick count).
CYCLE = (("100", 0, 0), ("100", 1, 0), ("100", 1, 1), ("100", 1, 2), ("010", 2, 2),
         ("001", 3, 0), ("001", 4, 0), ("001", 4, 1), ("001", 4, 2), ("010", 5, 2))

def next_ring(state):
    one_patterns = {1, 2, 7, 8, 9, 10, 13, 15}
    value = 0
    for cell in range(64):
        bit_tuple = [(state >> ((cell + dx) % 64)) & 1 for dx in (0, -1, 2, 1)]
        token = int("".join(map(str, bit_tuple)), 2)
        value += int(token in one_patterns) << cell
    return value

def verify(source):
    def read(name):
        with (source/name).open(encoding="ascii", newline="") as handle:
            return list(csv.DictReader(handle))

    ring_input = read("ring.csv")
    if len(ring_input) != len(SEEDS) * 32:
        raise ValueError("Incomplete/unexpected ring.csv")
    ring = {}
    for i, seed in enumerate(SEEDS):
        previous = int(seed, 16)
        sampled = 0
        dst = []
        for edge in range(32):
            row = ring_input[i * 32 + edge]
            en = int(edge % 4 != 2)
            valid = int(edge > 0 and en)
            if valid:
                sampled = previous % 21
            present = next_ring(previous) if edge else previous
            bits = f"{present:016X}"
            expected = {"seed":seed,"edge":str(edge),"load":str(int(edge==0)),"en":str(en),
                        "ring":bits,"residue":str(sampled),"valid":str(valid)}
            if row != expected:
                raise ValueError(f"CA oracle difference for {seed} at edge {edge}: {row} vs {expected}")
            dst.append({"edge":edge,"state":bits,"enable":en,"valid":valid,"out":sampled,
                        "previous":f"{previous:016X}","load":int(edge==0)})
            previous = present
        ring[seed] = dst

    traffic = []
    lanes = read("traffic.csv")
    if len(lanes) != 32:
        raise ValueError("Incomplete/unexpected traffic.csv")
    for i, row in enumerate(lanes):
        lamps, phase, count = CYCLE[i % len(CYCLE)]
        expected = {"edge":str(i),"lamps":lamps,"phase":str(phase),"count":str(count)}
        if row != expected:
            raise ValueError(f"FSM oracle difference at edge {i}: {row} vs {expected}")
        traffic.append({"edge":i,"lamps":lamps,"phase":phase,"state":PHASES[phase],"count":count})

    window = []
    a = b = c = 0
    rows = read("minimum.csv")
    if len(rows) != 32:
        raise ValueError("Incomplete/unexpected minimum.csv")
    for i, row in enumerate(rows):
        sample = SAMPLES[i % len(SAMPLES)]
        if i:
            a, b, c = sample, a, b
        low = min(a, b, c)
        mask = "".join(str(int(v == low)) for v in (a,b,c)) if (a,b,c).count(low) == 1 else "000"
        expected = {"edge":str(i),"input":str(sample),"newest":str(a),"middle":str(b),"oldest":str(c),"mask":mask}
        if row != expected:
            raise ValueError(f"Minimum oracle difference at edge {i}: {row} vs {expected}")
        window.append({"edge":i,"input":sample,"samples":[a,b,c],"mask":mask})
    return {"format":1,"source":"GHDL · VHDL-2008","ring":ring,"traffic":traffic,"minimum":window,
            "hashes":{p:sha256((source/p).read_bytes()).hexdigest() for p in TRACE_NAMES}}

def bundle(traces, output, payload):
    if output.is_symlink():
        raise ValueError("Refusing a symlink output directory")
    expected = set(SOURCE_NAMES) | set(TRACE_NAMES) | {"trace-data.js"}
    output.mkdir(parents=True, exist_ok=True)
    for p in output.iterdir():
        if p.name not in expected or p.is_symlink() or not p.is_file():
            raise ValueError(f"Unexpected previous output: {p.name}")
    for p in SOURCE_NAMES:
        origin = ROOT/"web"/p
        if origin.is_symlink() or not origin.is_file():
            raise ValueError(f"Missing static file: {p}")
        shutil.copyfile(origin, output/p)
    for p in TRACE_NAMES:
        shutil.copyfile(traces/p, output/p)
    expr = "window.VLSI_TRACE = " + json.dumps(payload, separators=(",",":")) + ";\n"
    (output/"trace-data.js").write_text(expr,encoding="utf-8")
    print(f"Built an offline demo with {len(expected)} allowable files.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--traces", type=Path, default=ROOT/"build")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    payload = verify(args.traces)
    print("Independent oracle matched 192 ring edges, 32 FSM edges and 32 window edges.")
    if args.output is not None:
        bundle(args.traces, args.output, payload)
