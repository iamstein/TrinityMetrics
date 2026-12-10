"""Build drug-development/disease-lit.js from the checked literature batches.

Usage:
    python3 -I _scripts/build-disease-lit.py _scripts/disease-lit drug-development/disease-lit.js

Each file in _scripts/disease-lit/ holds one batch: a research agent's figures,
with a verbatim quote from each source, and a second agent's check of every
prevalence and mortality figure against the source ("confirmed", "corrected",
"wrong" or "unverified"). A corrected figure replaces the original; a wrong one
is dropped. A source is marked read when the check of the figure it supports
was confirmed or corrected; otherwise it is marked as still to check.

Diseases under 10,000 people in the US are left out. The ILD batch fills the
ILD branch of the tree; every other batch goes under Autoimmune.
"""
import json
import os
import sys

POP = 334.9e6

# Names and labels tidied for the page, by the name the research agent used.
RENAME = {
    "Connective tissue disease-associated ILD (all subtypes)": ("SARD-ILD, all", "SARD-ILD"),
    "Progressive pulmonary fibrosis in autoimmune (SARD) ILD": ("Progressive SARD-ILD", "Progressive SARD-ILD"),
    "Rheumatoid arthritis-associated interstitial lung disease": ("Rheumatoid arthritis ILD", "RA-ILD"),
    "Systemic sclerosis-associated interstitial lung disease": ("Systemic sclerosis ILD", "SSc-ILD"),
    "Myositis-associated ILD (idiopathic inflammatory myopathy ILD, including antisynthetase syndrome)": ("Myositis ILD", "Myositis-ILD"),
    "Myositis-associated ILD (idiopathic inflammatory myopathy, including antisynthetase syndrome)": ("Myositis ILD", "Myositis-ILD"),
    "Sjögren's disease-associated ILD": ("Sjögren's ILD", "Sjögren's-ILD"),
    "Systemic lupus erythematosus-associated ILD": ("Lupus ILD", "SLE-ILD"),
    "Progressive pulmonary fibrosis (non-IPF fibrotic ILD)": ("Progressive pulmonary fibrosis, not IPF", "PPF, non-IPF"),
    "Idiopathic pulmonary fibrosis": ("Idiopathic pulmonary fibrosis (IPF)", "IPF"),
    "Idiopathic inflammatory myopathies (dermatomyositis, polymyositis)": ("Myositis (dermatomyositis, polymyositis)", "Myositis"),
    "Axial spondyloarthritis / ankylosing spondylitis": ("Axial spondyloarthritis", "Axial SpA"),
    "ANCA-associated vasculitis (GPA, MPA, EGPA)": ("ANCA-associated vasculitis", "ANCA vasculitis"),
    "Addison's disease (autoimmune adrenal insufficiency)": ("Addison's disease", "Addison's"),
}

# IPF prevalence: the US claims study (Fan 2026), read directly, in place of
# the North American meta-analysis the batch found.
OVERRIDE = {
    "Idiopathic pulmonary fibrosis": {
        "prev": [round(34.4e-5 * POP), round(67.1e-5 * POP)],
        "prev_note": "Prevalence is the age- and sex-adjusted range across case definitions in US claims, "
                     "34.4 to 67.1 per 100,000 (Fan 2026). A meta-analysis gives 27.2 per 100,000 for North America.",
        "source": {
            "cite": "Fan Y, Bao H, Pimple P, Olson AL, Nathan SD. Incidence rate and prevalence of idiopathic pulmonary "
                    "fibrosis in the United States 2017–2022. Ann Am Thorac Soc 2026;23(2):208–218.",
            "url": "https://doi.org/10.1513/AnnalsATS.202503-262OC", "supports": "prevalence", "checked": True, "quote": ""},
    },
}


# Batches in the order their groups appear in the tree, and diseases to put
# first within a batch.
BATCH_ORDER = ["ild", "rheumatic", "vasculitis-other", "neuro-endocrine", "gi-liver", "skin-blood-kidney"]
FIRST = ["Idiopathic pulmonary fibrosis (IPF)", "Progressive pulmonary fibrosis, not IPF",
         "SARD-ILD, all", "Progressive SARD-ILD"]


def rng(lo, hi):
    if lo is None and hi is None:
        return None
    if lo is None or hi is None or abs(lo - hi) < 1e-9:
        return lo if lo is not None else hi
    return [lo, hi]


def build(batch_key, data):
    checks = {}
    for c in data["verify"]["checks"]:
        checks[(c["name"], c["figure"])] = c
    out = []
    for d in data["research"]["diseases"]:
        if not d["above10k"]:
            continue
        name, short = RENAME.get(d["name"], (d["name"], d["short"]))
        cp, cm = checks.get((d["name"], "prevalence")), checks.get((d["name"], "mortality"))
        prev = rng(d["prevalence_low"], d["prevalence_high"])
        mort = rng(d["mortality5_low"], d["mortality5_high"])
        point = d["mortality5_point"]
        if cp and cp["status"] == "corrected":
            prev = rng(cp["corrected_low"], cp["corrected_high"])
        if cp and cp["status"] == "wrong":
            prev = None
        if cm and cm["status"] == "corrected":
            mort, point = rng(cm["corrected_low"], cm["corrected_high"]), None
        if cm and cm["status"] == "wrong":
            mort, point = None, None
        if mort is None and point is not None:
            mort = point
        ok = {"prevalence": bool(cp and cp["status"] in ("confirmed", "corrected")),
              "mortality": bool(cm and cm["status"] in ("confirmed", "corrected"))}
        sources = []
        for s in d["sources"]:
            sup = s["supports"]
            checked = (ok["prevalence"] and ok["mortality"]) if sup == "both" else ok.get(sup, s["how_read"] != "search_summary")
            sources.append({"cite": s["cite"], "url": s["url"], "supports": sup, "quote": s["quote"], "checked": checked})
        notes = []
        region = d["prevalence_region"]
        if prev is not None:
            notes.append("Prevalence: " + d["prevalence_basis"])
        if mort is not None:
            notes.append("Mortality: " + d["mortality_basis"])
        if d["notes"]:
            notes.append(d["notes"])
        n = {"name": name, "short": short, "group": d["parent"], "batch": batch_key,
             "prev": prev, "mort": mort, "measure": d["mortality_measure"] if mort is not None else None,
             "control": d["control_mortality5"], "age": d["median_age"],
             "nonUS": region if region not in ("US", "United States", "USA", "United States of America") else None,
             "note": " ".join(notes), "sources": sources}
        if isinstance(mort, list) and point is not None:
            n["mortMid"] = point
        o = OVERRIDE.get(d["name"])
        if o:
            n["prev"] = o["prev"]
            n["nonUS"] = None
            n["note"] = o["prev_note"] + " " + " ".join(x for x in notes if not x.startswith("Prevalence:"))
            n["sources"] = [o["source"]] + [s for s in sources if s["supports"] != "prevalence"]
        out.append(n)
    return out


def main(src_dir, dst):
    files = sorted(f[:-5] for f in os.listdir(src_dir) if f.endswith(".json"))
    files.sort(key=lambda k: BATCH_ORDER.index(k) if k in BATCH_ORDER else len(BATCH_ORDER))
    nodes = []
    for k in files:
        part = build(k, json.load(open(os.path.join(src_dir, k + ".json"), encoding="utf-8")))
        part.sort(key=lambda n: FIRST.index(n["name"]) if n["name"] in FIRST else len(FIRST))
        nodes += part
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write("/* Generated by _scripts/build-disease-lit.py from _scripts/disease-lit/*.json.\n"
                 "   Do not edit by hand. */\n")
        fh.write("window.DISEASE_LIT = ")
        json.dump(nodes, fh, ensure_ascii=False, indent=0)
        fh.write(";\n")
    print(len(nodes), "diseases written")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
