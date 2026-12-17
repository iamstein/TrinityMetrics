"""Build drug-development/disease-lit.js from the checked literature batches.

Usage:
    python3 -I _scripts/build-disease-lit.py _scripts/disease-lit drug-development/disease-lit.js

Each file in _scripts/disease-lit/ holds one batch: a research agent's figures,
with a verbatim quote from each source, and a second agent's check of every
prevalence and mortality figure against the source ("confirmed", "corrected",
"wrong" or "unverified"). A corrected figure replaces the original; a wrong one
is dropped. Citations are written from the Europe PMC records that
_scripts/resolve-citations.py stores in citations.json. A source is marked read when the check of the figure it supports
was confirmed or corrected; otherwise it is marked as still to check.

Diseases under 10,000 people in the US are left out. The page puts the
cancer batches under Cancer and the rest under Autoimmune, except ILD that is
not autoimmune, which joins the lung diseases.
"""
import json
import os
import re
import sys

POP = 334.9e6

# Names and labels tidied for the page, by the name the research agent used.
RENAME = {
    # Both of its figures are for hypothyroidism of any cause, so it is named
    # for that (checked 2026-12-16).
    "Hashimoto's thyroiditis": ("Hypothyroidism (mostly Hashimoto's)", "Hypothyroidism"),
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
    "Soft tissue sarcoma (soft tissue including heart)": ("Soft tissue sarcoma", "Soft tissue sarcoma"),
    "Neuroendocrine tumours (all sites)": ("Neuroendocrine tumours", "NET"),
    "Gallbladder and other biliary cancer": ("Gallbladder and other biliary", "Gallbladder"),
    "Testicular cancer": ("Testis", "Testis"), "Anal cancer": ("Anus", "Anus"),
    "Small intestine cancer": ("Small intestine", "Small intestine"), "Larynx cancer": ("Larynx", "Larynx"),
    "Bone and joint cancer": ("Bone and joint", "Bone"), "Vulvar cancer": ("Vulva", "Vulva"),
    "Eye and orbit cancer": ("Eye and orbit", "Eye"),
    "Diffuse large B-cell lymphoma": ("Diffuse large B-cell lymphoma", "DLBCL"),
    "Follicular lymphoma": ("Follicular lymphoma", "Follicular"),
    "Mantle cell lymphoma": ("Mantle cell lymphoma", "Mantle cell"),
    "Marginal zone lymphoma": ("Marginal zone lymphoma", "Marginal zone"),
    "Waldenström macroglobulinemia": ("Waldenström macroglobulinemia", "Waldenström"),
    "Hairy cell leukemia": ("Hairy cell leukemia", "Hairy cell"),
    "Myelodysplastic syndromes": ("Myelodysplastic syndromes", "MDS"),
    "Polycythemia vera": ("Polycythemia vera", "PV"), "Essential thrombocythemia": ("Essential thrombocythemia", "ET"),
    "Primary myelofibrosis": ("Primary myelofibrosis", "Myelofibrosis"),
    "Breast cancer HR+/HER2-": ("Breast, HR+/HER2−", "HR+/HER2−"), "Breast cancer HR+/HER2+": ("Breast, HR+/HER2+", "HR+/HER2+"),
    "Breast cancer HR-/HER2+": ("Breast, HR−/HER2+", "HR−/HER2+"), "Triple-negative breast cancer": ("Breast, triple-negative", "TNBC"),
    "Male breast cancer": ("Breast (male)", "Male breast"),
    "Non-small cell lung cancer": ("Non-small cell lung cancer", "NSCLC"), "Small cell lung cancer": ("Small cell lung cancer", "SCLC"),
    "Glioblastoma": ("Glioblastoma", "Glioblastoma"), "Hepatocellular carcinoma": ("Hepatocellular carcinoma", "HCC"),
    "Intrahepatic and extrahepatic cholangiocarcinoma": ("Cholangiocarcinoma", "Cholangio"),
    "Renal cell carcinoma": ("Renal cell carcinoma", "RCC"),
}

# Sources with no PubMed, PMC or DOI record in Europe PMC, cited by hand.
# Journal articles here were looked up by title; web pages carry the date
# they were read.
MANUAL = {
    "https://www.jrheum.org/content/49/2/165":
        "Haddad A, Saliba W, Lavi I, Batheesh A, Kasem S, Gazitt T, et al. The association of psoriatic arthritis with "
        "all-cause mortality and leading causes of death in psoriatic arthritis. J Rheumatol 2022;49(2):165-170. "
        "doi:10.3899/jrheum.210159. PMID 34266988.",
    "https://www.jrheum.org/content/49/7/688.tab-figures-data":
        "Kelty E, Ognjenovic M, Raymond WD, Inderjeeth CA, Keen HI, Preen DB, et al. Mortality rates in patients with "
        "ankylosing spondylitis with and without extraarticular manifestations and comorbidities: a retrospective cohort "
        "study. J Rheumatol 2022;49(7):688-693. doi:10.3899/jrheum.210909. PMID 35428706.",
    "https://www.cdc.gov/mmwr/volumes/72/wr/mm7229a3.htm":
        "Lites TD, Foster AL, Boring MA, Fallon EA, Odom EL, Seth P. Arthritis among children and adolescents aged <18 "
        "years — United States, 2017–2021. MMWR Morb Mortal Wkly Rep 2023;72:788-792. doi:10.15585/mmwr.mm7229a3.",
    "https://www.cdc.gov/diabetes/php/data-research/index.html":
        "Centers for Disease Control and Prevention. National Diabetes Statistics Report. Atlanta, GA: US Department of "
        "Health and Human Services. Web page, read 10 December 2026.",
    "https://www.niddk.nih.gov/health-information/endocrine-diseases/hashimotos-disease":
        "National Institute of Diabetes and Digestive and Kidney Diseases. Hashimoto's disease. Bethesda, MD: NIDDK. "
        "Patient information page, read 10 December 2026.",
    "https://www.niddk.nih.gov/health-information/endocrine-diseases/graves-disease":
        "National Institute of Diabetes and Digestive and Kidney Diseases. Graves' disease. Bethesda, MD: NIDDK. "
        "Patient information page, read 10 December 2026.",
    "https://www.cdc.gov/mmwr/volumes/69/wr/mm6941a2.htm":
        "Ellington TD, Henley SJ, Wilson RJ, Miller JW. Breast cancer survival among males by race, ethnicity, age, "
        "geographic region, and stage — United States, 2007–2016. MMWR Morb Mortal Wkly Rep 2020;69:1481-1484. "
        "doi:10.15585/mmwr.mm6941a2.",
    "https://www.ispor.org/heor-resources/presentations-database/presentation/intl2019-1846/89564":
        "Liang Y, Rascati K. Prevalence of primary immune thrombocytopenia among Texas Medicaid beneficiaries: analyses "
        "of an administrative claims database. ISPOR 2019. Conference abstract, not peer reviewed.",
    "https://seer.cancer.gov/archive/csr/1975_2017/results_single/sect_19_table.29_2pgs.pdf":
        "Howlader N, Noone AM, Krapcho M, et al, eds. SEER Cancer Statistics Review, 1975-2017, Table 19.29. "
        "Bethesda, MD: National Cancer Institute; 2020.",
    "https://seer.cancer.gov/archive/csr/1975_2017/results_merged/topic_survival.pdf":
        "Howlader N, Noone AM, Krapcho M, et al, eds. SEER Cancer Statistics Review, 1975-2017, Table 1.4. "
        "Bethesda, MD: National Cancer Institute; 2020.",
    "https://vizhub.healthdata.org/gbd-results/":
        "Global Burden of Disease Collaborative Network. Global Burden of Disease Study 2023 (GBD 2023) Results. "
        "Seattle, United States: Institute for Health Metrics and Evaluation (IHME), 2024.",
    "https://cdn.ymaws.com/mass-pa.com/resource/resmgr/events/2025/fall_2025/13._Aghavny_AndreaJeknavoria.pdf":
        "Ibiloye EA, Kathe N, Multani J, et al. Incidence, prevalence, and economic burden of granulomatosis with "
        "polyangiitis and microscopic polyangiitis in the United States. Poster EE28, ISPOR 2025. Conference poster, "
        "not peer reviewed.",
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
                    "fibrosis in the United States 2017–2022. Ann Am Thorac Soc 2026;23(2):208–218. "
                    "doi:10.1513/AnnalsATS.202503-262OC.",
            "url": "https://doi.org/10.1513/AnnalsATS.202503-262OC", "supports": "prevalence", "checked": True, "quote": ""},
    },
}


# Batches in the order their groups appear in the tree, and diseases to put
# first within a batch.
BATCH_ORDER = ["ild", "rheumatic", "vasculitis-other", "neuro-endocrine", "gi-liver", "skin-blood-kidney",
               "cancer-sites", "blood-subtypes", "solid-subtypes", "met-major", "met-other", "met-lymphoma"]
FIRST = ["Idiopathic pulmonary fibrosis (IPF)", "Progressive pulmonary fibrosis, not IPF",
         "SARD-ILD, all", "Progressive SARD-ILD"]


def authors(a):
    """Vancouver style: up to six authors, then et al."""
    names = [x.strip() for x in a.rstrip(".").split(",") if x.strip()]
    return ", ".join(names[:6]) + (", et al" if len(names) > 6 else "")


READ = "Web page, read 10 December 2026."


def web_cite(src):
    """Agency and charity pages, which have no journal record."""
    u, c = src["url"], re.sub(r"\s*\((?:NCI|render_region_5\.php|data endpoint[^)]*)\)|,\s*(?:National Cancer Institute|NCI)\s*$", "", src["cite"]).strip()
    if "seer.cancer.gov/statfacts" in u:
        return "National Cancer Institute. %s. Surveillance, Epidemiology, and End Results Program, Bethesda, MD. %s" % (
            c.replace("SEER Cancer Stat Facts", "SEER Cancer Stat Facts").rstrip("."), READ)
    if "seer.cancer.gov/statistics-network/explorer" in u:
        what = re.sub(r"^SEER\*Explorer,\s*", "", c).rstrip(".")
        return "National Cancer Institute. SEER*Explorer: %s. Surveillance Research Program, Bethesda, MD. %s" % (what, READ)
    if "cancer.org" in u:
        what = re.sub(r"^American Cancer Society,\s*", "", c).split(" (")[0].rstrip(".")
        return "American Cancer Society. %s. Atlanta, GA: American Cancer Society. %s" % (what, READ)
    return None


def cite_text(src, rec):
    """A full citation from the Europe PMC record, with any table or figure
    the research agent named kept as a locator. Without a record, a hand
    citation or a web-page citation; failing both, the agent's own."""
    if src["url"] in MANUAL:
        return MANUAL[src["url"]]
    if not rec or not rec.get("title"):
        return web_cite(src) or src["cite"]
    vol = rec["volume"] + ("(%s)" % rec["issue"] if rec["issue"] else "")
    where = ";".join(x for x in [vol] if x)
    if rec["pages"]:
        where += ":" + rec["pages"]
    text = "%s. %s. %s %s%s." % (authors(rec["authors"]), rec["title"], rec["journal"], rec["year"],
                                 (";" + where) if where else "")
    ids = []
    if rec["doi"]:
        ids.append("doi:" + rec["doi"])
    if rec["pmid"]:
        ids.append("PMID " + rec["pmid"])
    if ids:
        text += " " + ". ".join(ids) + "."
    loc = re.findall(r"\b(?:Table|Figure|Fig\.)\s*\w+", src["cite"])
    if loc:
        text += " " + ", ".join(dict.fromkeys(loc)) + "."
    return text


def rng(lo, hi):
    if lo is None and hi is None:
        return None
    if lo is None or hi is None or abs(lo - hi) < 1e-9:
        return lo if lo is not None else hi
    return [lo, hi]


def build_met(batch_key, data, cites):
    """Metastatic (or stage IV) entries, one per cancer, attached on the page
    right after the cancer named in parent."""
    checks = {(c["name"], c["figure"]): c for c in data["verify"]["checks"]}
    out = []
    for d in data["research"]["entries"]:
        if not d["above10k"] or d["prevalence_method"] == "none":
            continue
        cp, cm = checks.get((d["name"], "prevalence")), checks.get((d["name"], "mortality"))
        prev = rng(d["prevalence_low"], d["prevalence_high"])
        mort = d["mortality5"]
        if cp and cp["status"] == "corrected":
            prev = rng(cp["corrected_low"], cp["corrected_high"])
        if cp and cp["status"] == "wrong":
            prev = None
        if cm and cm["status"] == "corrected":
            mort = rng(cm["corrected_low"], cm["corrected_high"])
        if cm and cm["status"] == "wrong":
            mort = None
        if prev is None:
            continue
        ok = {"prevalence": bool(cp and cp["status"] in ("confirmed", "corrected")),
              "mortality": bool(cm and cm["status"] in ("confirmed", "corrected"))}
        sources = []
        for s in d["sources"]:
            sup = s["supports"]
            checked = (ok["prevalence"] and ok["mortality"]) if sup == "both" else ok.get(sup, s["how_read"] != "search_summary")
            rec = cites.get(s["url"]) or {}
            link = rec.get("link") if rec.get("link") and "webservices" in s["url"] else s["url"]
            sources.append({"cite": cite_text(s, rec or None), "url": link, "supports": sup, "quote": s["quote"], "checked": checked})
        how = ("Prevalence is a published estimate of people living with it. " if d["prevalence_method"] == "published" else
               "Prevalence is derived: new cases a year x share diagnosed at this stage x mean years lived, "
               "from the 5-year survival at a constant rate. It counts only people at this stage when diagnosed, "
               "not those whose cancer spread later, which makes it too low. A constant rate overstates "
               "years lived where most die within a few years, which makes it too high, and understates them "
               "where most survive and are cured, which makes it too low. Years lived come from relative survival, "
               "which leaves out deaths from other causes, and that also makes it too high. Read it as a rough size. ")
        notes = [how, "Prevalence: " + d["prevalence_basis"], "Mortality: " + d["mortality_basis"]]
        if d["notes"]:
            notes.append(d["notes"])
        out.append({"name": d["name"], "short": d["short"], "parentName": d["parent"], "batch": batch_key, "met": True,
                    "prevMethod": d["prevalence_method"], "prev": prev, "mort": mort,
                    "measure": d.get("mortality_measure", "relative") if mort is not None else None,
                    "note": " ".join(notes), "sources": sources})
    return out


def build(batch_key, data, cites):
    if "entries" in data["research"]:
        return build_met(batch_key, data, cites)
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
            rec = cites.get(s["url"]) or {}
            link = s["url"]
            if rec.get("link") and ("webservices" in link or link.endswith(".pdf") or "download" in link
                                    or "user-content" in link):
                link = rec["link"]
            sources.append({"cite": cite_text(s, cites.get(s["url"])), "url": link, "supports": sup,
                            "quote": s["quote"], "checked": checked})
        notes = []
        region = d["prevalence_region"]
        if prev is not None:
            notes.append("Prevalence: " + d["prevalence_basis"])
        if mort is not None:
            notes.append("Mortality: " + d["mortality_basis"])
        if d["notes"]:
            text = re.sub(r"\b(?:The )?median_age(?: field)? (?:holds|is)\b", "The age shown is", d["notes"])
            text = re.sub(r"\bmedian_age (\d+) is\b", r"The age shown, \1, is from", text)
            notes.append(text)
        n = {"name": name, "short": short, "group": d["parent"], "batch": batch_key,
             "prev": prev, "mort": mort, "measure": d["mortality_measure"] if mort is not None else None,
             "control": d["control_mortality5"], "age": d["median_age"],
             "stages": [[x["label"], x["pct_of_cases"], x["rel_survival5"]] for x in d.get("stages") or []],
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
    cpath = os.path.join(src_dir, "citations.json")
    cites = json.load(open(cpath, encoding="utf-8")) if os.path.exists(cpath) else {}
    files = sorted(f[:-5] for f in os.listdir(src_dir) if f.endswith(".json") and f != "citations.json")
    files.sort(key=lambda k: BATCH_ORDER.index(k) if k in BATCH_ORDER else len(BATCH_ORDER))
    nodes = []
    for k in files:
        part = build(k, json.load(open(os.path.join(src_dir, k + ".json"), encoding="utf-8")), cites)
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
