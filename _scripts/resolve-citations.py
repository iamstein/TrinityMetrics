"""Look up full citations for every source in _scripts/disease-lit/*.json.

Usage:
    python3 -I _scripts/resolve-citations.py _scripts/disease-lit

For each source URL that carries a PubMed ID, a PubMed Central ID or a DOI,
this asks the Europe PMC REST API for the record (a citation whose URL has
none of them is looked up by its title, and kept only on a close match) and stores authors, title,
journal, year, volume, issue, pages, DOI, PMID and PMCID in
_scripts/disease-lit/citations.json, keyed by URL. URLs already in that file
are not looked up again. Sources with none of the three (agency web pages,
conference posters) are left out, and the build keeps the citation the
research agent wrote for them.
"""
import difflib
import json
import os
import re
import sys
import subprocess
import time
import urllib.parse

API = "https://www.ebi.ac.uk/europepmc/webservices/rest/search"


def ident(url):
    # An agent sometimes cites the Europe PMC search it ran; run it again.
    m = re.search(r"europepmc/webservices/rest/search\?query=([^&]+)", url)
    if m:
        return urllib.parse.unquote(m.group(1))
    m = re.search(r"mdpi\.com/(\d{4}-\d{4})/(\d+)/(\d+)/(\d+)", url)
    if m and m.group(1) == "2072-6694":
        return 'DOI:"10.3390/cancers%s%02d%04d"' % (m.group(2), int(m.group(3)), int(m.group(4)))
    m = re.search(r"jci\.org/articles/view/(\d+)", url)
    if m:
        return 'DOI:"10.1172/JCI%s"' % m.group(1)
    m = re.search(r"pubmed\.ncbi\.nlm\.nih\.gov/(\d+)", url) or re.search(r"europepmc\.org/(?:article|abstract)/MED/(\d+)", url)
    if m:
        return "EXT_ID:%s AND SRC:MED" % m.group(1)
    m = re.search(r"(PMC\d+)", url)
    if m:
        return "PMCID:%s" % m.group(1)
    m = re.search(r"doi\.org/(10\.[^?#]+)", url)
    if m:
        return 'DOI:"%s"' % urllib.parse.unquote(m.group(1)).rstrip("/")
    return None


def title_of(cite):
    """The article title in a Vancouver-style citation: the text after the
    authors and before the journal."""
    parts = [x.strip() for x in re.split(r"\.\s+", cite) if x.strip()]
    return parts[1] if len(parts) > 2 else None


def similar(a, b):
    norm = lambda t: re.sub(r"[^a-z0-9 ]", "", (t or "").lower())
    return difflib.SequenceMatcher(None, norm(a), norm(b)).ratio()


def by_title(cite):
    t = title_of(cite)
    if not t or len(t) < 25:
        return None
    rec = fetch('TITLE:"%s"' % t.replace('"', ""))
    if rec and similar(rec["title"], t) > 0.85:
        return rec
    return None


def fetch(query):
    # curl rather than urllib: the macOS system Python's SSL stalls on this host.
    q = urllib.parse.urlencode({"query": query, "format": "json", "resultType": "core", "pageSize": 1})
    # Three tries; a record that still fails is left for the next run.
    for attempt in range(3):
        r = subprocess.run(["curl", "-s", "-m", "30", "-A", "disease-landscape-citations/1.0", API + "?" + q],
                           capture_output=True, text=True)
        if r.returncode == 0:
            break
        time.sleep(5)
    else:
        print("  gave up on", query, file=sys.stderr)
        return None
    res = json.loads(r.stdout)["resultList"]["result"]
    if not res:
        return None
    x = res[0]
    j = x.get("journalInfo") or {}
    pmid = x.get("pmid", "")
    return {
        "link": ("https://pubmed.ncbi.nlm.nih.gov/%s/" % pmid) if pmid else ("https://doi.org/" + x["doi"] if x.get("doi") else ""),
        "authors": x.get("authorString", ""),
        "title": (x.get("title") or "").rstrip("."),
        "journal": (j.get("journal") or {}).get("isoabbreviation") or (j.get("journal") or {}).get("title") or x.get("bookOrReportDetails", {}).get("publisher", ""),
        "year": j.get("yearOfPublication") or x.get("pubYear"),
        "volume": j.get("volume", ""),
        "issue": j.get("issue", ""),
        "pages": x.get("pageInfo", ""),
        "doi": x.get("doi", ""),
        "pmid": x.get("pmid", ""),
        "pmcid": x.get("pmcid", ""),
    }


def main(src_dir):
    path = os.path.join(src_dir, "citations.json")
    cites = json.load(open(path, encoding="utf-8")) if os.path.exists(path) else {}
    urls = []
    for f in sorted(os.listdir(src_dir)):
        if f.endswith(".json") and f != "citations.json":
            for d in (lambda r: r.get("diseases") or r.get("entries") or [])(json.load(open(os.path.join(src_dir, f), encoding="utf-8"))["research"]):
                urls += [s["url"] for s in d["sources"]]
    cite_of = {}
    for f in sorted(os.listdir(src_dir)):
        if f.endswith(".json") and f != "citations.json":
            for d in (lambda r: r.get("diseases") or r.get("entries") or [])(json.load(open(os.path.join(src_dir, f), encoding="utf-8"))["research"]):
                for x in d["sources"]:
                    cite_of.setdefault(x["url"], x["cite"])
    missing = []
    for u in dict.fromkeys(urls):
        if u in cites:
            continue
        q = ident(u)
        rec = fetch(q) if q else None
        time.sleep(0.3)
        # A search run again may return several papers: keep the first only
        # if it is the one the agent cited. Failing an identifier, look the
        # cited title up.
        if rec and "webservices" in u and similar(rec["title"], title_of(cite_of[u]) or "") < 0.85:
            rec = None
        if not rec:
            rec = by_title(cite_of[u])
            time.sleep(0.3)
        if rec:
            cites[u] = rec
            json.dump(cites, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
        else:
            missing.append(u)
    json.dump(cites, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=1, sort_keys=True)
    print(len(cites), "resolved;", len(missing), "kept as written:")
    for u in missing:
        print("  ", u)


if __name__ == "__main__":
    main(sys.argv[1])
