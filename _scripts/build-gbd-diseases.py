"""Build drug-development/disease-gbd.js from a Global Burden of Disease download.

Usage:
    python3 -I _scripts/build-gbd-diseases.py data/epidemeology/IHME-GBD_2023_DATA-2d8ea621-1/IHME-GBD_2023_DATA-2d8ea621-1.csv drug-development/disease-gbd.js

The download is the GBD Results tool (https://vizhub.healthdata.org/gbd-results/)
for the United States, 2023, all ages, both sexes, every cause, measures
Prevalence and Deaths, metric Number. It stays out of the repository (data/ is
ignored); this script and the figures it derives are what is committed.

Only chronic, non-cancer causes are kept, listed in KEEP below. Cancers come
from SEER instead, and acute causes are left out because their GBD prevalence
counts short episodes, which makes deaths divided by prevalence meaningless.
Causes that the literature batches cover (rheumatoid arthritis, multiple
sclerosis, inflammatory bowel disease, type 1 diabetes, psoriasis) are left to
those.

5-year mortality is derived from GBD's deaths attributed to the cause and its
prevalence, as 1 - exp(-5 * deaths / prevalence), which assumes a constant
death rate. It counts deaths from the disease among everyone living with it,
long-term survivors included.
"""
import csv
import json
import math
import sys

# GBD cause name -> (group, name shown, short label). None keeps the GBD name.
KEEP = {
    "Ischemic heart disease": ("Heart and circulation", None, "Ischemic heart"),
    "Ischemic stroke": ("Heart and circulation", None, "Ischemic stroke"),
    "Intracerebral hemorrhage": ("Heart and circulation", None, "Brain bleed (ICH)"),
    "Subarachnoid hemorrhage": ("Heart and circulation", None, "SAH"),
    "Hypertensive heart disease": ("Heart and circulation", None, "Hypertensive heart"),
    "Atrial fibrillation and flutter": ("Heart and circulation", None, "AFib"),
    "Other cardiomyopathy": ("Heart and circulation", "Cardiomyopathy (not alcoholic)", "Cardiomyopathy"),
    "Alcoholic cardiomyopathy": ("Heart and circulation", None, "Alcoholic CM"),
    "Myocarditis": ("Heart and circulation", None, "Myocarditis"),
    "Non-rheumatic calcific aortic valve disease": ("Heart and circulation", "Calcific aortic valve disease", "Aortic valve"),
    "Non-rheumatic degenerative mitral valve disease": ("Heart and circulation", "Degenerative mitral valve disease", "Mitral valve"),
    "Rheumatic heart disease": ("Heart and circulation", None, "Rheumatic heart"),
    "Lower extremity peripheral arterial disease": ("Heart and circulation", "Peripheral arterial disease", "PAD"),
    "Chronic obstructive pulmonary disease": ("Lung", None, "COPD"),
    "Asthma": ("Lung", None, "Asthma"),
    "Interstitial lung disease and pulmonary sarcoidosis": ("Lung", "ILD and pulmonary sarcoidosis (GBD)", "ILD (GBD)"),
    "Pneumoconiosis": ("Lung", None, "Pneumoconiosis"),
    "Alzheimer's disease and other dementias": ("Brain and nerves", None, "Dementia"),
    "Parkinson's disease": ("Brain and nerves", None, "Parkinson's"),
    "Motor neuron disease": ("Brain and nerves", "Motor neuron disease (mostly ALS)", "ALS / MND"),
    "Idiopathic epilepsy": ("Brain and nerves", None, "Epilepsy"),
    "Cirrhosis due to alcohol": ("Liver and digestive", None, "Alcoholic cirrhosis"),
    "Cirrhosis due to other causes": ("Liver and digestive", None, "Other cirrhosis"),
    "Nonalcoholic fatty liver disease including cirrhosis": ("Liver and digestive", "Fatty liver disease (MASLD) including cirrhosis", "MASLD"),
    "Chronic hepatitis B including cirrhosis": ("Liver and digestive", None, "Hepatitis B"),
    "Chronic hepatitis C including cirrhosis": ("Liver and digestive", None, "Hepatitis C"),
    "Pancreatitis": ("Liver and digestive", None, "Pancreatitis"),
    "Peptic ulcer disease": ("Liver and digestive", None, "Peptic ulcer"),
    "Chronic kidney disease due to diabetes mellitus type 2": ("Kidney and metabolic", "CKD due to type 2 diabetes", "CKD, diabetic"),
    "Chronic kidney disease due to hypertension": ("Kidney and metabolic", "CKD due to hypertension", "CKD, hypertensive"),
    "Chronic kidney disease due to glomerulonephritis": ("Kidney and metabolic", "CKD due to glomerulonephritis", "CKD, GN"),
    "Chronic kidney disease due to other and unspecified causes": ("Kidney and metabolic", "CKD, other causes", "CKD, other"),
    "Diabetes mellitus type 2": ("Kidney and metabolic", None, "Type 2 diabetes"),
    "Sickle cell disorders": ("Blood and genetic", None, "Sickle cell"),
    "Down syndrome": ("Blood and genetic", None, "Down syndrome"),
    "Congenital heart anomalies": ("Blood and genetic", None, "Congenital heart"),
    "HIV/AIDS": ("Infection", None, "HIV"),
    "Opioid use disorders": ("Mental health and addiction", None, "Opioid use"),
    "Alcohol use disorders": ("Mental health and addiction", None, "Alcohol use"),
    "Cocaine use disorders": ("Mental health and addiction", None, "Cocaine use"),
    "Amphetamine use disorders": ("Mental health and addiction", None, "Amphetamine use"),
    "Anorexia nervosa": ("Mental health and addiction", None, "Anorexia"),
}

# Chronic causes with no deaths attributed in GBD: listed with prevalence only.
NO_DEATHS = {
    "Major depressive disorder": "Mental health and addiction",
    "Bipolar disorder": "Mental health and addiction",
    "Schizophrenia": "Mental health and addiction",
    "Anxiety disorders": "Mental health and addiction",
    "Autism spectrum disorders": "Mental health and addiction",
    "Attention-deficit/hyperactivity disorder": "Mental health and addiction",
    "Migraine": "Brain and nerves",
    "Osteoarthritis": "Bones and joints",
    "Gout": "Bones and joints",
    "Low back pain": "Bones and joints",
    "Atopic dermatitis": "Skin",
    "Acne vulgaris": "Skin",
    "Urticaria": "Skin",
    "Age-related macular degeneration": "Eye",
    "Glaucoma": "Eye",
    "Cataract": "Eye",
    "Gastroesophageal reflux disease": "Liver and digestive",
    "Benign prostatic hyperplasia": "Kidney and metabolic",
    "Polycystic ovarian syndrome": "Kidney and metabolic",
}


def main(src, dst):
    rows = [r for r in csv.DictReader(open(src, encoding="utf-8")) if r["metric_name"] == "Number"]
    fig = {}
    for r in rows:
        fig.setdefault(r["cause_name"], {})[r["measure_name"]] = float(r["val"])
    year = rows[0]["year"]
    out = []
    for cause, (group, name, short) in KEEP.items():
        f = fig[cause]
        prev, deaths = f["Prevalence"], f["Deaths"]
        assert prev >= 1e4, cause
        mort = 100 * (1 - math.exp(-5 * deaths / prev))
        out.append({"gbd": cause, "group": group, "name": name or cause, "short": short,
                    "prev": round(prev), "deaths": round(deaths), "mort": round(mort, 1)})
    for cause, group in NO_DEATHS.items():
        f = fig[cause]
        assert "Deaths" not in f or f["Deaths"] == 0, cause
        out.append({"gbd": cause, "group": group, "name": cause, "prev": round(f["Prevalence"]), "deaths": 0})
    with open(dst, "w", encoding="utf-8") as fh:
        fh.write("/* Generated by _scripts/build-gbd-diseases.py from the GBD %s Results tool\n"
                 "   (United States, all ages, both sexes). Do not edit by hand. */\n" % year)
        fh.write("window.DISEASE_GBD = ")
        json.dump({"year": int(year), "causes": out}, fh, ensure_ascii=False, indent=0)
        fh.write(";\n")
    print(len(out), "causes written")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
