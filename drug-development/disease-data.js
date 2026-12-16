/* Disease Landscape data.

   A tree of disease groups and diseases. A disease carries, where a source
   gives it:
     prev:  US prevalence, people living with the disease, as a number or a
            [low, high] range
     mort:  5-year mortality in percent, as a number or a [low, high] range
     measure: "relative" for cancer (100 minus SEER 5-year relative
            survival, which removes deaths from other causes) or "allcause"
            (all-cause deaths in a cohort, which includes them)
     src:   keys into SOURCES
     note:  how the figure was reached, when it is not read straight off
     stages: [label, percent of new cases, 5-year relative survival] rows
   A node with children is a group and carries no figures of its own.

   US population for percentages: 334.9 million (Census Bureau estimate for
   July 2023, the year of the SEER prevalence counts). */
(function () {
  var POP = 334.9e6;

  // SEER Cancer Stat Facts, read 2026-12-10. Prevalence is for 2023 and
  // survival for diagnoses in 2016-2022 (SEER 21 excluding Illinois).
  var SHORT = { "Lung and bronchus": "Lung", "Breast (female)": "Breast", "Liver and bile duct": "Liver", "Kidney and renal pelvis": "Kidney", "Melanoma of the skin": "Melanoma", "Oral cavity and pharynx": "Oral cavity", "Brain and nervous system": "Brain", "Non-Hodgkin lymphoma": "NHL", "Hodgkin lymphoma": "Hodgkin", "Multiple myeloma": "Myeloma", "Acute myeloid leukemia": "AML", "Chronic lymphocytic leukemia": "CLL", "Chronic myeloid leukemia": "CML", "Acute lymphocytic leukemia": "ALL" };
  function seer(name, slug, prev, rs, stages, age) {
    return {
      name: name, short: SHORT[name], prev: prev, mort: round1(100 - rs), measure: "relative",
      src: ["seer"], seer: slug, age: age,
      stages: (stages || []).map(function (s) { return [s[0], s[1], s[2]]; })
    };
  }
  function withNote(n, note) { n.note = note; return n; }
  function cmlFix(n) {
    n.mort = round1(100 - 81.2);
    n.src = ["seer"];
    n.note = "Mortality is for confirmed Philadelphia chromosome-positive CML in SEER, diagnosed 2000 to 2019: 5-year relative " +
      "survival 81.2% (Sasaki 2023). SEER's own Chronic myeloid leukemia figure, 71.1% relative survival (28.9% mortality), " +
      "is for a category that also includes chronic myelomonocytic leukemia (CMML), atypical CML and CML not otherwise " +
      "specified, which do much worse, so it is not used. Relative survival depends strongly on age: 90.4% under 60, 82.4% " +
      "at 60 to 69 and 67% at 70 and over. Patients treated in specialist centres do better still: an Italian network " +
      "cohort of 1,433 patients had 88% 5-year overall survival, and 22 of them (1.5%) died of CML itself (Giai 2025). Prevalence is SEER's count " +
      "for its whole category, so it includes CMML and runs somewhat high.";
    n.sources = [
      { cite: "Sasaki K, Haddad FG, Short NJ, Jain N, Issa G, Jabbour E, Kantarjian H. Outcome of Philadelphia " +
          "chromosome-positive chronic myeloid leukemia in the United States since the introduction of imatinib therapy: " +
          "the Surveillance, Epidemiology, and End Results database, 2000-2019. Cancer 2023;129(23):3805-3814. " +
          "doi:10.1002/cncr.35038.",
        url: "https://doi.org/10.1002/cncr.35038", supports: "mortality", checked: true,
        quote: "The 5-year relative OS rate was 81.2% (95% CI, 79.4–83.0) overall, 90.4% (95% CI, 88.6–92.2) for age< 60, " +
          "82.4% (95% CI, 78.1–86.7) for age 60–69, and 67% (95% CI, 61.5–72.5) for age 70+years" },
      { cite: "National Cancer Institute. SEER Cancer Stat Facts: Chronic Myeloid Leukemia. Surveillance, Epidemiology, and " +
          "End Results Program, Bethesda, MD. Prevalence on 1 January 2023; 5-year relative survival for diagnoses in " +
          "2016–2022 (71.1%, not used). " + "Accessed 10 December 2026.",
        url: "https://seer.cancer.gov/statfacts/html/cmyl.html", supports: "prevalence", checked: true, quote: "" },
      { cite: "SEER. Site Recode ICD-O-3/WHO 2008 Definition: Chronic Myeloid Leukemia covers ICD-O-3 histologies 9863, " +
          "9875, 9876, 9945 and 9946.",
        url: "https://seer.cancer.gov/siterecode_b/icdo3_who2008", supports: "context", checked: true, quote: "" },
      { cite: "Giai V, Rosso T, Castagnetti F, et al. Chronic myeloid leukemia outcomes according to baseline risk and " +
          "first-line treatment in real-world settings: data from the Italian Network/CML Campus. Cancer 2025;131(13):e35963. " +
          "doi:10.1002/cncr.35963.",
        url: "https://doi.org/10.1002/cncr.35963", supports: "context", checked: true,
        quote: "At 5 years, 88% (95% CI, 86–90) of patients were alive." }
    ];
    return n;
  }
  function round1(x) { return Math.round(x * 10) / 10; }
  var LRD = ["Localized", "Regional", "Distant"];
  function lrd(a, b, c) { return [[LRD[0]].concat(a), [LRD[1]].concat(b), [LRD[2]].concat(c)]; }

  var tree = {
    name: "All diseases in this map",
    children: [
      {
        name: "Cancer", cat: "cancer",
        children: [
          {
            name: "Solid tumours",
            children: [
              seer("Lung and bronchus", "lungb", 661853, 29.5, lrd([24, 65.5], [21, 38.2], [51, 10.5]), 71),
              seer("Breast (female)", "breast", 4238585, 91.9, lrd([64, 100.0], [27, 87.5], [6, 33.8]), 64),
              seer("Prostate", "prost", 3700086, 98.2, lrd([69, 100.0], [14, 100.0], [9, 40.1]), 68),
              seer("Colorectal", "colorect", 1478528, 65.4, lrd([34, 91.3], [37, 75.2], [23, 16.9]), 66),
              seer("Pancreas", "pancreas", 113931, 13.7, lrd([15, 43.6], [28, 17.0], [51, 3.4]), 71),
              seer("Liver and bile duct", "livibd", 116514, 21.9, lrd([45, 37.4], [23, 13.4], [21, 3.6]), 68),
              seer("Stomach", "stomach", 150727, 39.8, lrd([32, 78.1], [23, 39.0], [35, 8.1]), 68),
              seer("Esophagus", "esoph", 55281, 22.2, lrd([19, 48.6], [32, 29.1], [39, 5.3]), 69),
              seer("Ovary", "ovary", 254621, 52.0, lrd([22, 91.9], [18, 70.1], [54, 31.5]), 63),
              seer("Uterus", "corp", 890295, 80.9, lrd([67, 94.9], [18, 70.1], [11, 19.9]), 64),
              seer("Cervix", "cervix", 305284, 68.8, lrd([41, 91.8], [37, 64.0], [16, 20.5]), 50),
              seer("Kidney and renal pelvis", "kidrp", 687999, 79.2, lrd([66, 93.6], [17, 77.6], [15, 20.3]), 65),
              seer("Bladder", "urinb", 763031, 79.1,
                [["In situ", 50, 98.0]].concat(lrd([34, 73.0], [7, 41.8], [6, 9.6])), 73),
              seer("Melanoma of the skin", "melan", 1573288, 94.7, lrd([77, 100.0], [10, 76.0], [5, 34.0]), 67),
              seer("Thyroid", "thyro", 1035274, 98.3, lrd([63, 99.9], [31, 98.1], [3, 48.3]), 51),
              seer("Oral cavity and pharynx", "oralcav", 461008, 69.9, lrd([26, 88.7], [55, 69.7], [12, 36.0]), 65),
              seer("Brain and nervous system", "brain", 196343, 32.9, lrd([77, 35.3], [14, 20.1], [2, 28.0]), 61)
            ]
          },
          {
            name: "Blood cancers",
            children: [
              withNote(seer("Non-Hodgkin lymphoma", "nhl", 872940, 74.3,
                [["Stage I", 21, 87.6], ["Stage II", 15, 79.7], ["Stage III", 17, 74.0], ["Stage IV", 37, 63.6]], 68),
                "SEER's Non-Hodgkin lymphoma category counts every lymphoma that is not Hodgkin, from slow ones such as follicular " +
                "and marginal zone lymphoma to aggressive ones such as diffuse large B-cell lymphoma, plus CLL found in lymph " +
                "nodes. Survival differs widely between them; the main subtypes are listed separately below."),
              seer("Hodgkin lymphoma", "hodg", 240775, 89.3,
                [["Stage I", 13, 92.7], ["Stage II", 38, 95.4], ["Stage III", 19, 87.7], ["Stage IV", 25, 82.8]], 38),
              withNote(seer("Multiple myeloma", "mulmy", 202793, 63.7, null, 69),
                "SEER's Myeloma category (ICD-O-3 9731, 9732, 9734) also counts solitary plasmacytoma of bone and extramedullary " +
                "plasmacytoma, single tumours that often do not progress to myeloma. They are a small share, and pull mortality " +
                "slightly below that of myeloma alone."),
              withNote(seer("Acute myeloid leukemia", "amyl", 83311, 33.4, null, 70),
                "SEER's Acute Myeloid Leukemia category covers the AML codes, including acute promyelocytic leukemia (9866), which " +
                "has much better survival, and therapy-related AML (9920). Acute monocytic leukemia (9891) is counted in a separate " +
                "SEER category, so it is left out here."),
              withNote(seer("Chronic lymphocytic leukemia", "clyl", 235781, 90.2, null, 71),
                "SEER counts CLL (9823) here only when it is found in the blood, bone marrow or spleen. The same disease found in " +
                "lymph nodes, small lymphocytic lymphoma, is counted under Non-Hodgkin lymphoma, so the prevalence here runs low."),
              // SEER's "Chronic myeloid leukemia" category also holds CMML,
              // atypical CML and CML not otherwise specified, so its survival
              // is not that of CML. Mortality here is for confirmed
              // Ph-positive CML (Sasaki 2023); prevalence stays SEER's.
              cmlFix(seer("Chronic myeloid leukemia", "cmyl", 76692, 71.1, null, 67)),
              withNote(seer("Acute lymphocytic leukemia", "alyl", 126118, 73.2, null, 18),
                "SEER's category covers B- and T-lymphoblastic leukemia and Burkitt cell leukemia. The median age at diagnosis is " +
                "18, and survival is far better in children than in adults, so the figure is an average of two very different groups.")
            ]
          }
        ]
      }
    ]
  };

  // Interstitial lung disease and autoimmune diseases, from the checked
  // literature batches built by _scripts/build-disease-lit.py into
  // disease-lit.js. Each carries its own sources.
  function branch(name, cat, list, sub) {
    var top = { name: name, cat: cat, children: [] }, groups = {};
    list.forEach(function (d) {
      var n = { name: d.name, short: d.short, prev: d.prev, mort: d.mort, measure: d.measure, control: d.control,
        age: d.age, nonUS: d.nonUS, note: d.note, sources: d.sources };
      if (d.mortMid != null) { n.mortMid = d.mortMid; }
      if (!sub(d)) { top.children.push(n); return; }
      if (!groups[d.group]) { groups[d.group] = { name: d.group, children: [] }; top.children.push(groups[d.group]); }
      groups[d.group].children.push(n);
    });
    return top;
  }
  // Autoimmune ILD (SARD-ILD) is the first group under Autoimmune. ILD that
  // is not autoimmune (IPF, progressive fibrosis of other causes, fibrotic
  // sarcoidosis) joins the lung diseases under Other chronic diseases.
  var L = window.DISEASE_LIT || [];
  var CANCER_BATCHES = ["cancer-sites", "blood-subtypes", "solid-subtypes"];
  function isCancer(d) { return CANCER_BATCHES.indexOf(d.batch) >= 0; }
  function isMet(d) { return !!d.met; }
  function nonAutoimmuneILD(d) { return d.batch === "ild" && d.group === "Interstitial lung disease"; }

  // Extra cancer sites join Solid tumours or Blood cancers; subtypes sit in a
  // group under them named for their site, so the site keeps its own dot.
  var solid = tree.children[0].children[0], blood = tree.children[0].children[1], subGroups = {};
  L.filter(isCancer).forEach(function (d) {
    var n = { name: d.name, short: d.short, prev: d.prev, mort: d.mort, measure: d.measure, age: d.age,
      nonUS: d.nonUS, note: d.note, sources: d.sources, stages: d.stages };
    if (d.mortMid != null) { n.mortMid = d.mortMid; }
    var isBlood = d.batch === "blood-subtypes";
    var home = isBlood ? blood : solid;
    if (d.group === "Solid tumours" || d.group === "Breast (male)" || d.group === "Leukemia and myeloid neoplasms") {
      home.children.push(n);
      return;
    }
    var gname = d.group.replace(/ \(female\)$/, "") + " subtypes";
    if (!subGroups[gname]) { subGroups[gname] = { name: gname, children: [] }; home.children.push(subGroups[gname]); }
    subGroups[gname].children.push(n);
  });
  L.forEach(function (d) { if (d.batch === "ild" && !nonAutoimmuneILD(d)) { d.group = "Autoimmune ILD (SARD-ILD)"; } });
  tree.children.push(branch("Autoimmune", "autoimmune",
    L.filter(function (d) { return !nonAutoimmuneILD(d) && !isCancer(d) && !isMet(d); }),
    function () { return true; }));
  var lungILD = branch("", "", L.filter(nonAutoimmuneILD), function () { return false; }).children;

  // Metastatic (or stage IV) entries go right after their cancer, in the
  // same group, so the two sit together in the list.
  L.filter(isMet).forEach(function (d) {
    var n = { name: d.name, short: d.short, prev: d.prev, mort: d.mort, measure: d.measure, met: true,
      note: d.note, sources: d.sources, prevMethod: d.prevMethod };
    var placed = false;
    (function find(g) {
      if (placed || !g.children) { return; }
      for (var i = 0; i < g.children.length; i++) {
        if (g.children[i].name === d.parentName && !g.children[i].children) {
          g.children.splice(i + 1, 0, n); placed = true; return;
        }
        find(g.children[i]);
        if (placed) { return; }
      }
    })(tree.children[0]);
    if (!placed) { tree.children[0].children[0].children.push(n); }
  });

  // Other chronic diseases from the Global Burden of Disease, built by
  // _scripts/build-gbd-diseases.py into disease-gbd.js.
  var G = window.DISEASE_GBD;
  if (G) {
    var groups = [], byGroup = {};
    G.causes.forEach(function (c) {
      if (!byGroup[c.group]) { byGroup[c.group] = { name: c.group, children: [] }; groups.push(byGroup[c.group]); }
      var n = { name: c.name, short: c.short, prev: c.prev, deaths: c.deaths, src: ["gbd"] };
      if (c.mort != null) { n.mort = c.mort; n.measure = "gbd"; }
      else { n.noDeaths = true; n.note = "GBD attributes no deaths to this cause, so it has no dot on the chart."; }
      byGroup[c.group].children.push(n);
    });
    if (byGroup.Lung) { byGroup.Lung.children = lungILD.concat(byGroup.Lung.children); }
    tree.children.push({ name: "Other chronic diseases", cat: "other", children: groups });
  }

  // checked: "read" when the figure was read in the paper or its abstract;
  // "summary" when it comes from a search summary of the abstract and has
  // still to be checked against the paper.
  var SOURCES = {
    gbd: {
      cite: "Global Burden of Disease Collaborative Network. Global Burden of Disease Study 2023 (GBD 2023) Results. " +
        "Seattle: Institute for Health Metrics and Evaluation (IHME), 2024. United States, 2023, all ages, both sexes.",
      url: "https://vizhub.healthdata.org/gbd-results/", checked: "read"
    },
    seer: {
      cite: "National Cancer Institute, SEER Cancer Stat Facts. Prevalence 2023; 5-year relative survival for diagnoses in 2016–2022.",
      url: "https://seer.cancer.gov/statfacts/", checked: "read"
    }
  };

  // Every disease carries its own list of full citations. SEER is cited one
  // Stat Facts page per cancer, GBD once with the query that produced the
  // figures.
  var SEER_ACCESSED = "Accessed 10 December 2026.";
  var GBD_CITE = "Global Burden of Disease Collaborative Network. Global Burden of Disease Study 2023 (GBD 2023) Results. " +
    "Seattle, United States: Institute for Health Metrics and Evaluation (IHME), 2024. Query: United States of America, 2023, " +
    "all ages, both sexes, prevalence and deaths, number. Downloaded 10 December 2026.";
  (function cite(n) {
    (n.children || []).forEach(cite);
    if (n.children || n.sources) { return; }
    if (n.seer) {
      n.sources = [{
        cite: "National Cancer Institute. SEER Cancer Stat Facts: " + n.name + ". Surveillance, Epidemiology, and End Results " +
          "Program, Bethesda, MD. Prevalence on 1 January 2023 (people alive who were ever diagnosed); 5-year relative survival " +
          "for diagnoses in 2016–2022, SEER 21 excluding Illinois; stage at diagnosis and median age at diagnosis as given on the page. " + SEER_ACCESSED,
        url: "https://seer.cancer.gov/statfacts/html/" + n.seer + ".html", supports: "both", checked: true, quote: ""
      }];
    } else if ((n.src || []).indexOf("gbd") >= 0) {
      n.sources = [{ cite: GBD_CITE, url: "https://vizhub.healthdata.org/gbd-results/", supports: "both", checked: true, quote: "" }];
    }
  })(tree);

  window.DISEASE_LANDSCAPE = { tree: tree, sources: SOURCES, population: POP };
})();
