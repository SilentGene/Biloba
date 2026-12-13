"""Regression test for Biloba Dated 1. Run after building as in BUILD.txt.
python3 test-dated.py ALE-b59dfaf/src bin
Compiles a separate test executable and leaves the release binaries untouched.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import os
import re
import subprocess
import sys

src, binary = (Path(x).resolve() for x in sys.argv[1:])
units = "ALE ALE_util exODT model_scaled traceback_scaled undated fractionMissing"
objects = [binary / (unit + ".o") for unit in units.split()]
libs = "-lbpp-phyl -lbpp-seq -lbpp-core -lboost_serialization".split()
flags = "-std=c++14 -O2 -DNDEBUG -fPIC -ffunction-sections -fdata-sections".split()
species = "((S1:4,(S2:1,S3:1):3):2,(S4:3,(S5:2,S6:2):1):3);"
genes = "((S6_G1,(S5_G2,S4_G3)),((S2_G4,S1_G5),(S3_G6,S3_G7)));"

def inject(code, marker, extra):
    if code.count(marker) != 1:
        raise ValueError("Unexpected ALE source revision")
    return code.replace(marker, extra + marker)

with TemporaryDirectory() as tmp:
    work = Path(tmp)
    main = inject((src / "ALEml.cpp").read_text(), "  for (int i=0;i<samples;i++)\n    {\n      ++pd;",
                  "  RandomTools::setSeed(42);\n")
    sampler = inject((src / "sample_scaled.cpp").read_text(), "  int N_parts=gp_ids.size();",
                     "  const int start_rank=rank, start_time=t_i;\n")
    # A traceback step must sum to the forward mass for this clade,
    # time and branch, including at a speciation boundary.
    sampler = inject(sampler, "  int step_i=-1;", """
  auto forward = start_time == (int)time_slice_times[start_rank].size()
      ? qvec[g_id+1][start_rank+1][0][e]
      : qvec[g_id+1][start_rank][start_time][e];
  if (!(resum > 0) || !std::isfinite(resum) || !std::isfinite(forward)
      || std::abs(forward-resum) > 1e-8*std::abs(forward))
    throw std::runtime_error("Dated traceback disagrees with forward recurrence");
""")
    (work / "main.cpp").write_text(main)
    (work / "sample.cpp").write_text(sampler)
    (work / "genes.nwk").write_text(genes + "\n")
    (work / "species.nwk").write_text(species + "\n")

    def run(*cmd):
        subprocess.run(cmd, cwd=work, check=True, stdout=subprocess.DEVNULL)

    run(os.environ.get("CXX", "g++"), *flags, "-I", src, "main.cpp", "sample.cpp",
        *objects, "-Wl,--gc-sections", *libs, "-o", "check")
    run(binary / "ALEobserve", "genes.nwk")
    run("./check", "species.nwk", "genes.nwk.ale", "sample=1000", "separators=_")
    rec = (work / "species.nwk_genes.nwk.ale.ml_rec").read_text()
    rows = rec.split("1000 reconciled G-s:")[1].split("# of")[0].strip().splitlines()
    tips = sorted(re.findall(r"S\d+_G\d+", genes))
    if len(rows) != 1000 or any(not row.endswith(";") or
            sorted(re.findall(r"S\d+_G\d+", row)) != tips for row in rows):
        raise ValueError("Incomplete dated reconciliation")
    print("Passed 1000 dated samples with forward mass and leaf checks")
