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
  var SHORT = { "Lung and bronchus": "Lung", "Breast (female)": "Breast", "Liver and intrahepatic bile duct": "Liver", "Kidney and renal pelvis": "Kidney", "Melanoma of the skin": "Melanoma", "Oral cavity and pharynx": "Oral cavity", "Brain and nervous system": "Brain", "Non-Hodgkin lymphoma": "NHL", "Hodgkin lymphoma": "Hodgkin", "Multiple myeloma": "Myeloma", "Acute myeloid leukemia": "AML", "Chronic lymphocytic leukemia": "CLL", "Chronic myeloid leukemia": "CML", "Acute lymphocytic leukemia": "ALL" };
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
      "is for a category that also includes chronic myelomonocytic leukemia (CMML) and atypical CML, which do much " +
      "worse, so it is not used. Relative survival depends strongly on age: 90.4% under 60, 82.4% " +
      "at 60 to 69 and 67% at 70 and over. Patients treated in specialist centres do better still: an Italian network " +
      "cohort of 1,433 patients had 88% 5-year overall survival, and 22 of them (1.5%) died of CML itself (Giai 2025). Prevalence " +
      "runs from SEER's count for its whole category, 76,692, to about 150,000, a model estimate of people with Ph-positive CML " +
      "in 2025 (Kantarjian 2025; an earlier model by the same group projected 112,000 for 2020). CMML adds a little to SEER's " +
      "count: about 4.4 per million people are diagnosed with it a year, about 1,500 in the US, and the median survival is " +
      "1.3 years, so perhaps 3,000 to 4,000 of the 76,692 (an estimate made in the check of 16 December 2026). The models " +
      "assume a lower death rate than SEER finds, which is one reason they run higher. Sasaki's cohort is the 25% of SEER's " +
      "CML cases coded BCR::ABL1-positive (2,866 of 11,324); most of the rest are coded CML not otherwise specified, probably " +
      "mostly ordinary Ph-positive CML whose test result the registry did not record, so the coded quarter may not be typical.";
    n.prev = [76692, 150000];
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
        quote: "At 5 years, 88% (95% CI, 86–90) of patients were alive." },
      { cite: "Huang X, Cortes J, Kantarjian H. Estimations of the increasing prevalence and plateau prevalence of chronic " +
          "myeloid leukemia in the era of tyrosine kinase inhibitor therapy. Cancer 2012;118(12):3123-3127. The 2025 figure " +
          "of about 150,000 is from Kantarjian and colleagues, Management of chronic myeloid leukemia in 2025, as reported " +
          "in search results and not read in full.",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3342429", supports: "prevalence", checked: false, quote: "" },
      { cite: "SEER 18, 2004-2015 (ASH 2020 abstract): CMML incidence 4.4 per million a year and median overall survival 1.3 " +
          "years, among 4,437 patients.", url: "https://ash.confex.com/ash/2020/webprogram/Paper136350.html",
        supports: "context", checked: false, quote: "" }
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
              seer("Liver and intrahepatic bile duct", "livibd", 116514, 21.9, lrd([45, 37.4], [23, 13.4], [21, 3.6]), 68),
              seer("Stomach", "stomach", 150727, 39.8, lrd([32, 78.1], [23, 39.0], [35, 8.1]), 68),
              seer("Esophagus", "esoph", 55281, 22.2, lrd([19, 48.6], [32, 29.1], [39, 5.3]), 69),
              seer("Ovary", "ovary", 254621, 52.0, lrd([22, 91.9], [18, 70.1], [54, 31.5]), 63),
              seer("Uterus", "corp", 890295, 80.9, lrd([67, 94.9], [18, 70.1], [11, 19.9]), 64),
              seer("Cervix", "cervix", 305284, 68.8, lrd([41, 91.8], [37, 64.0], [16, 20.5]), 50),
              seer("Kidney and renal pelvis", "kidrp", 687999, 79.2, lrd([66, 93.6], [17, 77.6], [15, 20.3]), 65),
              withNote(seer("Bladder", "urinb", 763031, 79.1,
                [["In situ", 50, 98.0]].concat(lrd([34, 73.0], [7, 41.8], [6, 9.6])), 73),
                "SEER counts in situ bladder cancer, which stays in the bladder lining and has 98% 5-year relative survival, " +
                "in both the prevalence and the survival here; it is half of all new cases. Invasive bladder cancer alone does worse."),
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
  // SEER sites renamed on the page after the literature was gathered.
  var SITE_RENAMED = { "Liver and bile duct": "Liver and intrahepatic bile duct" };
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
    var gname = (SITE_RENAMED[d.group] || d.group).replace(/ \(female\)$/, "") + " subtypes";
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
        if (g.children[i].name === (SITE_RENAMED[d.parentName] || d.parentName) && !g.children[i].children) {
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
  // Checked on 16 December 2026 against a US source where GBD's prevalence
  // looked out of line. The range runs from one to the other; mortality stays
  // GBD's own ratio of deaths to prevalence.
  var STROKE = { agree: "An American Heart Association report puts US adults living after a stroke at about 10 million in 2020; GBD's three stroke entries add up to 7.8 million. Roughly in line; the split between kinds of stroke is GBD's own.",
      src: { cite: "American Heart Association. Projections of stroke prevalence in the US to 2050 (Stroke, 2026).", url: "https://www.eurekalert.org/news-releases/1152331" } };
  var GBD_CHECK = {
    "HIV/AIDS": { alt: 1238000, note: "CDC estimates 1.24 million people aged 13 and over living with HIV at the end of 2022, " +
        "diagnosed and undiagnosed; GBD's figure is 45% higher.",
      src: { cite: "CDC. Estimated HIV Incidence and Prevalence in the United States, 2018–2022. HIV Surveillance Supplemental Report 2024;29(1).",
        url: "https://www.cdc.gov/hiv-data/nhss/estimated-hiv-incidence-and-prevalence.html" } },
    "Chronic hepatitis C including cirrhosis": { alt: 2200000, note: "NHANES estimates 2.2 million US adults with current " +
        "hepatitis C infection in 2017 to March 2020; models that add people NHANES misses, such as people who inject drugs, give " +
        "2.5 to 4 million. GBD's 4.6 million is above all of them.",
      src: { cite: "Hall EW, et al. Estimating hepatitis C prevalence in the United States, 2017–2020. Hepatology 2025.",
        url: "https://pubmed.ncbi.nlm.nih.gov/38739849/" } },
    "Sickle cell disorders": { alt: 100000, note: "CDC puts the number with sickle cell disease at about 100,000, from two 2010 " +
        "studies, and says the exact number is unknown; GBD's figure is about 40% lower.",
      src: { cite: "CDC. Data and Statistics on Sickle Cell Disease.", url: "https://www.cdc.gov/sickle-cell/data/index.html" } },
    "Down syndrome": { alt: 206366, note: "A US model estimated 206,000 people with Down syndrome in 2010 (de Graaf 2017); " +
        "GBD's figure is about half that.",
      src: { cite: "de Graaf G, Buckley F, Skotko BG. Estimation of the number of people with Down syndrome in the United States. " +
          "Genet Med 2017;19(4):439–447.", url: "https://www.nature.com/articles/gim2016127" } },
    "Asthma": { alt: 26799588, note: "The National Health Interview Survey counts 26.8 million people with current asthma in " +
        "2022 (8.2%); GBD's figure is 35% higher.",
      src: { cite: "CDC. Most Recent National Asthma Data (NHIS 2022).", url: "https://www.cdc.gov/asthma-data/about/most-recent-asthma-data.html" } },
    "Alzheimer's disease and other dementias": { alt: 7400000, note: "The Alzheimer's Association estimates 7.4 million " +
        "Americans aged 65 and over with Alzheimer's dementia alone in 2026, more than GBD's figure for all dementias.",
      src: { cite: "Alzheimer's Association. Alzheimer's Disease Facts and Figures.", url: "https://www.alz.org/alzheimers-dementia/facts-figures" } },
    "Alcohol use disorders": { note: "GBD counts alcohol dependence. The National Survey on Drug Use and Health counts 28.9 " +
        "million people aged 12 and over with an alcohol use disorder in 2023, by the broader DSM-5 definition, which includes " +
        "mild disorder, so the two are not the same group.",
      src: { cite: "NIAAA. Alcohol Use Disorder (AUD) in the United States (NSDUH 2023).",
        url: "https://www.niaaa.nih.gov/alcohols-effects-health/alcohol-topics/alcohol-facts-and-statistics/alcohol-use-disorder-aud-united-states" } },
    "Nonalcoholic fatty liver disease including cirrhosis": { alt: 61900000, note: "NHANES liver scans in 2017 to March " +
        "2020 found MASLD in about 31% of US adults, about 62 million people; GBD's figure is 30% lower.",
      src: { cite: "Prevalence of steatotic liver disease (MASLD, MetALD, and ALD) in the United States: NHANES 2017-2020. " +
          "PubMed 37949334. MASLD 31.3% of adults; a second NHANES study puts this at 61.9 million adults.", url: "https://pubmed.ncbi.nlm.nih.gov/37949334/" } },
    "Rheumatic heart disease": { note: "No US count of people with rheumatic heart disease was found to compare with. The " +
        "disease is rare in the US outside some groups, and GBD's 660,000 is a model estimate that may count heart damage " +
        "found only on a scan. Treat it with caution." },
    "Chronic obstructive pulmonary disease": { alt: 14200000, note: "In the CDC's survey (BRFSS) 14.2 million US adults said " +
        "in 2021 that a doctor had diagnosed COPD, which misses undiagnosed disease; GBD's figure is 40% higher.",
      src: { cite: "Trends in the Prevalence of Chronic Obstructive Pulmonary Disease Among Adults Aged ≥18 Years — United " +
          "States, 2011–2021. MMWR 2023;72(46).", url: "https://www.cdc.gov/mmwr/volumes/72/wr/mm7246a1.htm" } },
    "Idiopathic epilepsy": { note: "GBD counts idiopathic epilepsy only. The CDC counts about 2.9 million US adults and 456,000 " +
        "children with active epilepsy of any cause in 2021 and 2022, about 2.4 times GBD's figure.",
      src: { cite: "CDC. Epilepsy Facts and Stats.", url: "https://www.cdc.gov/epilepsy/data-research/facts-stats/index.html" } },
    "Lower extremity peripheral arterial disease": { agree: "The American Heart Association puts US peripheral artery disease " +
        "at 7 to 12 million or more; GBD's 11.5 million is in that range.",
      src: { cite: "American Heart Association. Health Disparities in Peripheral Artery Disease (scientific statement).",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC11520198" } },
    "Parkinson's disease": { agree: "The Parkinson's Foundation estimates 1.11 million people in the US with Parkinson's; " +
        "GBD's 1.0 million is close.",
      src: { cite: "Parkinson's Foundation. Statistics.", url: "https://www.parkinson.org/understanding-parkinsons/statistics" } },
    "Chronic hepatitis B including cirrhosis": { agree: "CDC estimates 580,000 to 2.4 million people with chronic hepatitis B; " +
        "GBD's 1.1 million is in that range.",
      src: { cite: "Screening and Testing for Hepatitis B Virus Infection: CDC Recommendations — United States, 2023. MMWR Recomm Rep 2023;72(1).",
        url: "https://www.cdc.gov/mmwr/volumes/72/rr/rr7201a1.htm" } },
    "Diabetes mellitus type 2": { agree: "CDC counts 38.4 million people with diabetes of any type in 2021, diagnosed or not; " +
        "GBD's 39.0 million for type 2 is close, if a little high since about 2 million have type 1.",
      src: { cite: "CDC. National Diabetes Statistics Report.", url: "https://www.cdc.gov/diabetes/php/data-research/index.html" } },
    "Ischemic heart disease": { alt: 12800000, note: "In the National Health Interview Survey, 4.9% of US adults said in 2025 " +
        "that they had been diagnosed with coronary heart disease, about 12.8 million people (4.9% of about 262 million adults); " +
        "GBD's figure is 38% higher, and self-report misses some. GBD also attributes about 27% more deaths to it than the CDC " +
        "counts (371,506 in 2022).",
      src: { cite: "CDC/NCHS. FastStats: Heart Disease.", url: "https://www.cdc.gov/nchs/fastats/heart-disease.htm" } },
    "Atrial fibrillation and flutter": { alt: 10550000, note: "A 2024 study of hospital records put diagnosed atrial " +
        "fibrillation at 10.55 million US adults at least; GBD's figure is 30% lower.",
      src: { cite: "Noubiap JJ, et al. Current national prevalence of diagnosed atrial fibrillation in the United States. JACC 2024 " +
          "(UCSF; reported by NHLBI).", url: "https://www.nhlbi.nih.gov/news/2024/atrial-fibrillation-estimated-affect-about-1-22-americans" } },
    "Ischemic stroke": { agree: "An American Heart Association report puts US adults living after a stroke at about 10 million " +
        "in 2020; GBD's three stroke entries add up to 7.8 million, of which ischemic stroke is 6.7 million. Roughly in line.",
      src: { cite: "American Heart Association. Projections of stroke prevalence in the US to 2050 (Stroke, 2026).",
        url: "https://www.eurekalert.org/news-releases/1152331" } },
    "Motor neuron disease": { note: "The CDC's National ALS Registry estimates about 30,000 people living with ALS; GBD's " +
        "figure is 40% higher, partly because motor neuron disease includes rarer conditions besides ALS.",
      src: { cite: "CDC National ALS Registry. Incidence and Prevalence Fact Sheet, 2024.",
        url: "https://www.cdc.gov/mmwr/volumes/67/wr/mm6707a3.htm" } },
    "Opioid use disorders": { alt: 5000000, note: "The National Survey on Drug Use and Health found about 5 million adults with " +
        "an opioid use disorder in the past year in 2023 (NCHS Data Brief 544); GBD's figure is 40% higher.",
      src: { cite: "NCHS Data Brief No. 544 (2025), from the 2023 NSDUH.", url: "https://www.cdc.gov/nchs/data/databriefs/db544.pdf" } },
    "Chronic kidney disease due to diabetes mellitus type 2": { agree: "GBD's four kinds of chronic kidney disease add up to 38.8 million; the CDC estimates 35.5 million US " +
        "adults with chronic kidney disease (2017 to March 2020 NHANES). The total agrees; the split by cause is GBD's own.",
      src: { cite: "CDC. Chronic Kidney Disease in the United States, 2023.", url: "https://www.cdc.gov/kidney-disease/php/data-research/index.html" } },
    "Chronic kidney disease due to hypertension": { agree: "GBD's four kinds of chronic kidney disease add up to 38.8 million; the CDC estimates 35.5 million US " +
        "adults with chronic kidney disease (2017 to March 2020 NHANES). The total agrees; the split by cause is GBD's own.",
      src: { cite: "CDC. Chronic Kidney Disease in the United States, 2023.", url: "https://www.cdc.gov/kidney-disease/php/data-research/index.html" } },
    "Chronic kidney disease due to glomerulonephritis": { agree: "GBD's four kinds of chronic kidney disease add up to 38.8 million; the CDC estimates 35.5 million US " +
        "adults with chronic kidney disease (2017 to March 2020 NHANES). The total agrees; the split by cause is GBD's own.",
      src: { cite: "CDC. Chronic Kidney Disease in the United States, 2023.", url: "https://www.cdc.gov/kidney-disease/php/data-research/index.html" } },
    "Chronic kidney disease due to other and unspecified causes": { agree: "GBD's four kinds of chronic kidney disease add up to 38.8 million; the CDC estimates 35.5 million US " +
        "adults with chronic kidney disease (2017 to March 2020 NHANES). The total agrees; the split by cause is GBD's own.",
      src: { cite: "CDC. Chronic Kidney Disease in the United States, 2023.", url: "https://www.cdc.gov/kidney-disease/php/data-research/index.html" } },
    "Congenital heart anomalies": { alt: 2400000, note: "A CDC study estimated 2.4 million people living with a congenital " +
        "heart defect in the US in 2010, 1.4 million of them adults; GBD's figure is under a quarter of that.",
      src: { cite: "CDC. Estimating the Number of People with Congenital Heart Defects Living in the United States.",
        url: "https://www.cdc.gov/ncbddd/heartdefects/features/kf-chd-estimates-us.html" } },
    "Cirrhosis due to alcohol": { agree: "NHANES 1999-2010 put US adults with cirrhosis of any cause at about 633,000 " +
        "(Scaglione 2015); GBD's two cirrhosis entries add up to 555,000, before cirrhosis from hepatitis and fatty liver, which " +
        "GBD counts under those diseases. Roughly in line.",
      src: { cite: "Scaglione S, et al. The epidemiology of cirrhosis in the United States: a population-based study. J Clin " +
          "Gastroenterol 2015.", url: "https://pubmed.ncbi.nlm.nih.gov/25291348/" } },
    "Cirrhosis due to other causes": { agree: "NHANES 1999-2010 put US adults with cirrhosis of any cause at about 633,000 " +
        "(Scaglione 2015); GBD's two cirrhosis entries add up to 555,000. Roughly in line.",
      src: { cite: "Scaglione S, et al. The epidemiology of cirrhosis in the United States: a population-based study. J Clin " +
          "Gastroenterol 2015.", url: "https://pubmed.ncbi.nlm.nih.gov/25291348/" } },
    "Major depressive disorder": { alt: 21700000, note: "NAMI, citing NIMH's survey figures, gives 8.3% of US adults with a " +
        "major depressive episode in a year, about 21.7 million (my multiplication by about 262 million adults); GBD's figure is " +
        "under two thirds of that. The two definitions differ.",
      src: { cite: "NAMI. Mental Health by the Numbers (citing NIMH).", url: "https://www.nami.org/mhstats" } },
    "Bipolar disorder": { alt: 7300000, note: "NAMI, citing NIMH, gives 2.8% of US adults with bipolar disorder in a year, " +
        "about 7.3 million (my multiplication); GBD's figure is under a third of that.",
      src: { cite: "NAMI. Mental Health by the Numbers (citing NIMH).", url: "https://www.nami.org/mhstats" } },
    "Schizophrenia": { agree: "NAMI, citing NIMH, gives under 1% of US adults with schizophrenia; GBD's 1.6 million is about 0.5% " +
        "of the population, which fits.",
      src: { cite: "NAMI. Mental Health by the Numbers (citing NIMH).", url: "https://www.nami.org/mhstats" } },
    "Gout": { agree: "NHANES 2015-2016 found gout in 3.9% of US adults, about 9.2 million; GBD's 7.9 million is close.",
      src: { cite: "Chen-Xu M, et al. Contemporary prevalence of gout and hyperuricemia in the United States and decadal trends: " +
        "NHANES 2007-2016. Arthritis Rheumatol 2019.", url: "https://pubmed.ncbi.nlm.nih.gov/30618180/" } },
    "Attention-deficit/hyperactivity disorder": { alt: 22500000, note: "The CDC counts about 7 million children aged 3 to 17 " +
        "with a current ADHD diagnosis in 2022 and 15.5 million adults in 2023, about 22.5 million together; GBD's 4.3 million " +
        "is a fifth of that. The CDC figures are diagnoses as parents and adults report them; GBD's is its model of people " +
        "meeting the diagnostic criteria.",
      src: { cite: "CDC. Data on ADHD in Children; and ADHD Diagnosis and Treatment Among Adults, MMWR 2024;73(40).",
        url: "https://www.cdc.gov/mmwr/volumes/73/wr/mm7340a1.htm" } },
    "Autism spectrum disorders": { alt: 5440000, note: "The CDC estimated 5.4 million US adults with autism in 2017, before " +
        "children are counted; GBD's figure for all ages is 3.3 million.",
      src: { cite: "CDC. Estimated Number of Adults Living with Autism Spectrum Disorder in the United States, 2017.",
        url: "https://archive.cdc.gov/www_cdc_gov/autism/publications/adults-living-with-autism-spectrum-disorder.html" } },
    "Atopic dermatitis": { alt: 29000000, note: "A US survey study found atopic dermatitis in 7.6% of adults and 12.7% of " +
        "children in 2024, about 19.8 million adults and 9.2 million children; GBD's 4.6 million is a sixth of that.",
      src: { cite: "HealthDay report of a study of atopic dermatitis prevalence in the US, 2021 to 2024.",
        url: "https://www.healthday.com/dermatology-special/2021-to-2024-saw-increase-in-prevalence-of-atopic-dermatitis" } },
    "Migraine": { note: "The National Health Interview Survey found 15.3% of US adults with migraine or severe headache in " +
        "three months of 2015, about 40 million; GBD's 56 million counts children too and a longer period. The two do not " +
        "measure the same thing, so no range is drawn.",
      src: { cite: "Burch R, et al. The prevalence and impact of migraine and severe headache in the United States. Headache 2018.",
        url: "https://pubmed.ncbi.nlm.nih.gov/29527677/" } },
    "Intracerebral hemorrhage": STROKE,
    "Subarachnoid hemorrhage": STROKE,
    "Non-rheumatic calcific aortic valve disease": { agree: "The PREVUE-VALVE screening study found aortic stenosis in 3.1% of Americans 65 and " +
        "over, about 1.8 million; GBD's 2.6 million for all ages is roughly in line.",
      src: { cite: "PREVUE-VALVE, presented at TCT 2025 (American College of Cardiology report).",
        url: "https://www.acc.org/latest-in-cardiology/articles/2025/10/24/16/56/mon-2pm-prevue-valve-tct-2025" } },
    "Non-rheumatic degenerative mitral valve disease": { note: "The PREVUE-VALVE screening study found mitral regurgitation in 2% of Americans " +
        "65 and over, about 1.2 million, and an older estimate gives 2 to 2.5 million; GBD's 3.5 million is higher. GBD may count " +
        "milder disease.",
      src: { cite: "PREVUE-VALVE, presented at TCT 2025 (American College of Cardiology report).",
        url: "https://www.acc.org/latest-in-cardiology/articles/2025/10/24/16/56/mon-2pm-prevue-valve-tct-2025" } },
    "Pneumoconiosis": { note: "GBD's 22,000 may be far too low. A study of Medicare claims found 345,000 to 677,000 " +
        "beneficiaries with a pneumoconiosis claim over 1999-2019, about 70% of them asbestosis; that counts everyone over 21 " +
        "years with loose case definitions, so it is not a count at one time, but it is 15 to 30 times GBD's figure. If GBD's " +
        "prevalence is low, the mortality shown is too high.",
      src: { cite: "Pneumoconiosis in Medicare fee-for-service beneficiaries, 1999-2019. Am J Ind Med (CDC/NIOSH).",
        url: "https://stacks.cdc.gov/view/cdc/230306" } },
    "Amphetamine use disorders": { alt: 1600000, note: "The National Survey on Drug Use and Health counted 1.6 million people " +
        "aged 12 and over with methamphetamine use disorder in 2024; GBD's figure, which includes methamphetamine, is a third " +
        "lower. GBD attributes about 6,600 deaths a year to amphetamine use disorders, far fewer than the CDC's count of " +
        "overdose deaths involving psychostimulants, about 16,000 in 2019 and more since, so the mortality shown is low.",
      src: { cite: "US Sentencing Commission hearing statement, August 2025, citing the 2024 NSDUH.",
        url: "https://www.ussc.gov/sites/default/files/pdf/amendment-process/public-hearings-and-meetings/20250805/Jones.pdf" } },
    "Hypertensive heart disease": { note: "GBD counts as hypertensive heart disease only people with heart failure caused by " +
        "high blood pressure, not the roughly 120 million US adults with high blood pressure; its high mortality is that of " +
        "heart failure. No US count to compare with was found." },
    "Age-related macular degeneration": { name: "Vision loss from macular degeneration", note: "GBD counts the people whose " +
        "eyesight is moderately or severely impaired, or who are blind, because of macular degeneration, not everyone who has it." },
    "Glaucoma": { name: "Vision loss from glaucoma", note: "GBD counts the people whose eyesight is moderately or severely " +
        "impaired, or who are blind, because of glaucoma, not everyone who has it." },
    "Cataract": { name: "Vision loss from cataract", note: "GBD counts the people whose eyesight is moderately or severely " +
        "impaired, or who are blind, because of cataract, not everyone who has it." }
  };
  if (G) {
    var groups = [], byGroup = {};
    G.causes.forEach(function (c) {
      if (!byGroup[c.group]) { byGroup[c.group] = { name: c.group, children: [] }; groups.push(byGroup[c.group]); }
      var n = { name: c.name, short: c.short, prev: c.prev, deaths: c.deaths, src: ["gbd"] };
      if (c.mort != null) { n.mort = c.mort; n.measure = "gbd"; }
      else { n.noDeaths = true; n.note = "GBD attributes no deaths to this cause, so it has no dot on the chart."; }
      var chk = GBD_CHECK[c.gbd];
      if (chk) {
        if (chk.name) { n.name = chk.name; }
        if (chk.alt) { n.prev = [Math.min(c.prev, chk.alt), Math.max(c.prev, chk.alt)]; }
        if (chk.note) { n.note = chk.note + (n.note ? " " + n.note : ""); }
        n.gbdCheck = chk;
      }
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
      if (n.gbdCheck && n.gbdCheck.src) {
        n.sources.push({ cite: n.gbdCheck.src.cite, url: n.gbdCheck.src.url, supports: "prevalence", checked: true, quote: "" });
      }
    }
  })(tree);

  // The check of 16 December 2026: does the label match what the source
  // counted, which measure is it, and does a second source agree? Each entry
  // gets a status and a sentence, shown in its details panel.
  var CHECKED = "Checked 16 December 2026. ";
  // American Cancer Society, Cancer Facts & Figures 2026, Table 7: 5-year
  // relative survival, all stages, diagnoses 2015-2021, from SEER. Leukemia
  // types are for adults (20 and over), from the leukemia section.
  var ACS = { "Lung and bronchus": 28, "Breast (female)": 92, "Prostate": 98, "Colorectal": 65, "Pancreas": 13,
    "Liver and intrahepatic bile duct": 22, "Stomach": 38, "Esophagus": 22, "Ovary": 52, "Uterus": 81, "Cervix": 68,
    "Kidney and renal pelvis": 79, "Bladder": 79, "Melanoma of the skin": 95, "Thyroid": 98, "Oral cavity and pharynx": 69,
    "Brain and nervous system": 33, "Non-Hodgkin lymphoma": 74, "Hodgkin lymphoma": 89, "Multiple myeloma": 62,
    "Acute myeloid leukemia": "30 in adults", "Chronic lymphocytic leukemia": "89 in adults", "Chronic myeloid leukemia": "70 in adults",
    "Acute lymphocytic leukemia": "49 in adults and 90 in under-20s" };
  var SEER_CAVEAT = ["Non-Hodgkin lymphoma", "Multiple myeloma", "Acute myeloid leukemia", "Chronic lymphocytic leukemia",
    "Acute lymphocytic leukemia", "Bladder"];
  // Literature entries read against their notes: a label that did not match
  // was changed; these pass with a caveat the note states.
  var LIT_CHANGED = {
    "Hypothyroidism (mostly Hashimoto's)": "Renamed from Hashimoto's thyroiditis: both figures are for hypothyroidism of any cause.",
    "Non-small cell lung cancer, metastatic (stage IV)": "Prevalence lowered: the derived 199,625 was larger than the published " +
      "count for all metastatic lung cancer, 160,743, which it is part of."
  };
  var LIT_CAVEAT = {
    "Primary myelofibrosis": "Prevalence counts all myelofibrosis; mortality is for primary myelofibrosis only.",
    "Testicular cancer, metastatic (distant)": "Prevalence counts men cured of metastatic disease, not only those living with it.",
    "Celiac disease": "Prevalence includes people never diagnosed, most of them; mortality is for biopsy-diagnosed patients.",
    "Polymyalgia rheumatica": "All-cause mortality in people around 72, about the same as people of that age without it.",
    "Giant cell arteritis": "All-cause mortality in people around 75; most of it is the mortality of that age.",
    "Bullous pemphigoid": "All-cause mortality in people around 80; matched people without it had 27 to 41%.",
    "Myasthenia gravis": "All-cause mortality in a cohort with median age 69, with no matched comparison.",
    "Polycythemia vera": "All-cause mortality in an older registry population, not excess mortality.",
    "Essential thrombocythemia": "All-cause mortality in an older registry population, not excess mortality.",
    "Neuroendocrine tumours": "Mortality is from overall survival, not relative survival, so it counts deaths from other causes.",
    "Juvenile idiopathic arthritis": "Prevalence counts children only, and mortality rests on 4 deaths.",
    "Behçet's disease": "The only US prevalence rests on 13 cases; the true count may be under 10,000.",
    "Pulmonary sarcoidosis with fibrosis (Scadding stage IV)": "Prevalence ranges from 2,400 to 40,000; the dot sits at a guess.",
    "Mantle cell lymphoma": "Survival is for 2010-2016; more recent SEER data suggest mortality is now lower.",
    "Hypothyroidism (mostly Hashimoto's)": null
  };
  function rangeOf(v) { return Array.isArray(v) && v[0] !== v[1]; }
  // Second sources looked up for entries that had one, in the second round
  // of the check. "status" replaces the entry's result; without it the text
  // is added and the result stays. "mort" replaces the mortality.
  var ACSURL = "https://www.cancer.org/cancer/types/";
  function acs(t, path, pct, years) {
    return { status: "passed", text: "The American Cancer Society, from SEER, gives " + pct + "% 5-year relative survival for " +
      years + " diagnoses, all stages; the figure here agrees.", src: { cite: "American Cancer Society. Survival rates for " + t + ".",
      url: ACSURL + path } };
  }
  var CSR = { cite: "SEER Cancer Statistics Review 1975-2016, 5-year relative survival by histology.", url: "https://seer.cancer.gov/archive/csr/1975_2016/" };
  var SECOND = {
    "Anus": acs("anal cancer", "anal-cancer/detection-diagnosis-staging/survival-rates.html", 71, "2015-2018"),
    "Kaposi sarcoma": acs("Kaposi sarcoma", "kaposi-sarcoma/detection-diagnosis-staging/survival.html", 75, "2015-2021"),
    "Vulva": acs("vulvar cancer", "vulvar-cancer/detection-diagnosis-staging/survival-rates.html", 71, "2008-2014"),
    "Small intestine": { status: "passed", text: "The American Cancer Society gives 69% 5-year relative survival for small " +
      "intestine adenocarcinoma, all stages, close to the figure here; SEER's group also counts carcinoid tumours, which do better.",
      src: { cite: "American Cancer Society. Survival rates for small intestine cancer.", url: ACSURL + "small-intestine-cancer/detection-diagnosis-staging/survival-rates.html" } },
    "Larynx": { status: "passed", text: "The American Cancer Society's Cancer Facts & Figures 2026, Table 7, gives 62% 5-year " +
      "relative survival for 2015-2021, so 38% mortality; the figure here agrees. Its website gives 57% for all stages " +
      "combined over the same years, so 43%." },
    "Testis": { status: "passed", text: "The American Cancer Society's Cancer Facts & Figures 2026, Table 7, gives 95% 5-year " +
      "relative survival for 2015-2021; the figure here agrees." },
    "Soft tissue sarcoma": { status: "passed", text: "An older SEER figure, for 2000-2018, gives 65 to 68% 5-year survival " +
      "across all stages, so 32 to 35% mortality; the figure here agrees." },
    "Eye and orbit": { status: "caveat", text: "SEER studies of uveal melanoma, the commonest eye cancer in adults, give 76 to 81% " +
      "5-year relative survival, so 19 to 24% mortality, a little worse than the figure here; SEER's eye and orbit group also " +
      "counts retinoblastoma in children, which nearly always survive.", src: { cite: "Survival rates with uveal melanoma in the " +
      "United States (SEER).", url: "https://pubmed.ncbi.nlm.nih.gov/12750098/" } },
    "Glioblastoma": { status: "passed", text: "The cancer registries' association (NAACCR), from CBTRUS data for 2001-2017, gives " +
      "6.8% of glioblastoma patients alive at five years; the figure here agrees.", src: { cite: "NAACCR. Glioblastoma brain tumors.",
      url: "https://narrative.naaccr.org/glioblastoma-brain-tumors/page/9" } },
    "Small cell lung cancer": { status: "passed", text: "SEER's Cancer Statistics Review gives 6.5% 5-year relative survival for " +
      "small cell lung cancer diagnosed 2010-2016, so 93.5% mortality, close to the figure here.", src: CSR },
    "Hairy cell leukemia": { status: "passed", text: "SEER's Cancer Statistics Review gives 93.5 to 94.7% 5-year relative " +
      "survival in two editions; the figure here agrees.", src: CSR },
    "Marginal zone lymphoma": { status: "passed", text: "SEER's Cancer Statistics Review gives 88.7 to 90.0% 5-year relative " +
      "survival in two editions, so 10 to 11% mortality, close to the figure here.", src: CSR },
    "Systemic sclerosis": { status: "changed", mort: [14.1, 20.2], text: "A French multicentre cohort found 85.9% alive at five " +
      "years from diagnosis, so 14.1% mortality, lower than the Swedish 20.2%; mortality is now the range between them.",
      src: { cite: "Survival and prognosis factors in systemic sclerosis: data of a French multicenter cohort, systematic review, " +
        "and meta-analysis. Arthritis Res Ther 2019.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6446383/" } },
    "SARD-ILD, all": { status: "changed", mort: [15.3, 46], text: "A Danish population-based cohort found 5-year survival of 73 to " +
      "85% across the kinds of autoimmune ILD, so 15 to 27% mortality, much lower than the UK primary-care cohort's 46%. " +
      "Mortality is now the range from the lowest to the highest; the matched controls' 21% belong to the UK figure.",
      src: { cite: "Interstitial lung disease in connective tissue diseases: survival patterns in a population-based cohort. " +
        "J Clin Med 2021.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8584507/" } },
    "Progressive SARD-ILD": { status: "caveat", text: "A Shanghai cohort of progressive fibrosing ILD of mixed causes, 39% of it " +
      "autoimmune, found 48% alive at five years, so 52% mortality, higher than the figure here; no second cohort of progressive " +
      "autoimmune ILD alone was found.", src: { cite: "Predictors of mortality in progressive fibrosing interstitial lung diseases. " +
        "Front Pharmacol 2021.", url: "https://www.ncbi.nlm.nih.gov/pmc/articles/PMC8546258/" } },
    "Pemphigus vulgaris": { status: "caveat", text: "An Israeli cohort of 245 people with pemphigus found 93.4% alive at five " +
      "years, so 6.6% mortality, far below the UK cohort's 37.7%. The UK patients were around 71, and their matched controls had " +
      "15.2%; both studies find mortality two to three times that of people the same age.", src: { cite: "Kridin K, et al. " +
      "Mortality and cause of death in patients with pemphigus. Acta Derm Venereol 2017.",
      url: "https://www.medicaljournals.se/acta/content/html/10.2340/00015555-2611" } },
    "Eosinophilic esophagitis": { text: "A second claims study, for 2020-2023, gives 147.4 per 100,000, about 490,000 people, " +
      "agreeing with the prevalence here; the mortality has one source." },
    "Immune thrombocytopenia": { text: "An Oklahoma study gives 11.2 per 100,000, about 37,500 people, inside the prevalence " +
      "range here; the mortality has one source.", src: { cite: "Terrell DR, et al. Prevalence of primary immune thrombocytopenia " +
      "in Oklahoma. Am J Hematol 2012.", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC3429719" } }
  };
  SECOND["Pulmonary sarcoidosis with fibrosis (Scadding stage IV)"] = { status: "changed", text: "An independent check found " +
    "the low prevalence used only the 2% with fibrosis at diagnosis, leaving out those who develop it later; it now starts at " +
    "the central 10%. A JAMA review gives 12% to 18% mortality within 5 years, now the point and high end.",
    src: { cite: "Belperio JA, et al. Diagnosis and treatment of pulmonary sarcoidosis: a review. JAMA 2022.",
      url: "https://jamanetwork.com/journals/jama/fullarticle/2789537" } };
  SECOND["Testicular cancer, metastatic (distant)"] = { status: "changed", text: "An independent check found the constant " +
    "rate understates the years lived by men cured of metastatic disease, so the prevalence is now a range up to about 34,000. " +
    "It counts survivors of a metastatic diagnosis; men with active metastatic disease number a few thousand." };
  SECOND["ANCA-associated vasculitis"] = { status: "changed", text: "An independent check found the high prevalence applied " +
    "a rate per adult to the whole population; it is now 110,000, from US adults. The two prevalence sources differ threefold." };
  SECOND["Prostate, metastatic"] = { status: "caveat", text: "An independent check found the note compared a count of men " +
    "metastatic at diagnosis with a published total that also counts recurrences, and called a second study independent when " +
    "it shares authors; both are corrected. The prevalence, from the published count, stands." };
  SECOND["Non-small cell lung cancer"] = { status: "caveat", text: "An independent check found one published NSCLC " +
    "prevalence, from SEER-18 in 2016 (Ganti 2021), which the note now gives; its definition is unclear. Both ends of the " +
    "range are derived from SEER's count for all lung cancer." };
  ["Breast, HR+/HER2−", "Breast, HR+/HER2+", "Breast, HR−/HER2+", "Breast, triple-negative"].forEach(function (k) {
    SECOND[k] = { status: "passed", text: "SEER's breast subtype page gives 95.8, 92.2, 87.0 and 78.7% 5-year relative survival " +
      "for HR+/HER2−, HR+/HER2+, HR−/HER2+ and triple-negative, 2016-2022; the figure here agrees. This is the source's own " +
      "page, so it checks the copying.", src: { cite: "SEER Cancer Stat Facts: Female Breast Cancer Subtypes.",
      url: "https://seer.cancer.gov/statfacts/html/breast-subtypes.html" } };
  });
  function audit(n) {
    var sec = SECOND[n.name];
    if (sec) {
      var base = auditFirst(n);
      return sec.status ? { status: sec.status, text: CHECKED + sec.text } : { status: base.status, text: base.text + " " + sec.text };
    }
    return auditFirst(n);
  }
  function auditFirst(n) {
    if (n.name === "Chronic myeloid leukemia") {
      return { status: "changed", text: CHECKED + "Mortality replaced: SEER's group also counts CMML and other diseases. " +
        "The new figure is for confirmed Philadelphia-positive CML (Sasaki 2023, read in full). Prevalence is now a range up " +
        "to a model estimate for Ph-positive CML; CMML makes up about 5% of SEER's count." };
    }
    if (n.seer) {
      var acs = ACS[n.name];
      var t = CHECKED + "Survival agrees with the American Cancer Society's figure from SEER, " + acs +
        "% for diagnoses in 2015-2021 (Cancer Facts & Figures 2026). The ACS uses SEER's own groups, so this checks the copying, " +
        "not what the group contains" + (SEER_CAVEAT.indexOf(n.name) >= 0 ? "; SEER's definition was read for that, and the note says what it includes." :
          "; for a solid tumour the group is the organ named.");
      return { status: SEER_CAVEAT.indexOf(n.name) >= 0 ? "caveat" : "passed", text: t };
    }
    if ((n.src || []).indexOf("gbd") >= 0) {
      var chk = n.gbdCheck;
      if (chk && chk.agree) { return { status: "passed", text: CHECKED + chk.agree }; }
      if (chk && (chk.alt || chk.name)) {
        return { status: "changed", text: CHECKED + (chk.name ? "Renamed for what GBD counts." :
          "GBD's prevalence differs from a US source, so the figure is now a range from one to the other (see the note).") };
      }
      if (chk) { return { status: "caveat", text: CHECKED + "See the note." }; }
      return { status: "partly", text: CHECKED + "GBD's figures are model estimates. This one was compared only with figures " +
        "remembered, not looked up, and did not look far out of line; it has not been checked against a second source." };
    }
    var nm = n.name, txt = CHECKED + "The note was read for whether the label matches what the sources counted, and which " +
      "measure is used. Prevalence: " + (rangeOf(n.prev) ? "a range across sources or definitions" : "one figure") +
      ". Mortality: " + (n.mort == null ? "none" : rangeOf(n.mort) ? "a range across sources" : "one source") + ".";
    if (LIT_CHANGED[nm]) { return { status: "changed", text: CHECKED + LIT_CHANGED[nm] }; }
    if (LIT_CAVEAT[nm]) { return { status: "caveat", text: txt + " " + LIT_CAVEAT[nm] }; }
    if (n.met) { return { status: "caveat", text: txt + " Mortality is for people metastatic at diagnosis; most people living " +
      "with metastatic disease had a recurrence, and may do differently." }; }
    return { status: rangeOf(n.prev) && rangeOf(n.mort) ? "passed" : "partly", text: txt };
  }
  // Excess mortality: the part of the 5-year mortality the disease adds.
  // Relative survival and GBD's figures count only the disease's deaths
  // already. An all-cause figure has the deaths of people the same age
  // without the disease taken off: the study's matched controls where it
  // had them, otherwise US deaths over five years from the cohort's typical
  // age, from the number surviving to each age in the US life table for
  // 2022 (NCHS, NVSR 74(2), Table 1), below.
  var LX = [100000, 99440, 99395, 99367, 99345, 99328, 99313, 99299, 99287, 99275, 99265, 99255, 99244, 99229, 99208, 99178, 99138, 99088, 99029, 98962, 98887, 98805, 98715, 98617, 98512, 98399, 98277, 98148, 98010, 97863, 97708, 97543, 97371, 97190, 97003, 96809, 96608, 96399, 96181, 95954, 95717, 95469, 95209, 94937, 94654, 94360, 94051, 93725, 93379, 93010, 92617, 92199, 91753, 91276, 90760, 90201, 89596, 88943, 88238, 87475, 86653, 85772, 84832, 83836, 82786, 81682, 80520, 79290, 77995, 76628, 75186, 73669, 72069, 70374, 68571, 66643, 64613, 62394, 60062, 57569, 54964, 52170, 49235, 46160, 42950, 39649, 36237, 32811, 29327, 25837, 22402, 19084, 15946, 13044, 10427, 8130, 6171, 4552, 3257, 2258, 1513];
  function background(age) {
    function l(a) { var i = Math.min(99, Math.floor(a)), f = a - i; return LX[i] * (1 - f) + LX[i + 1] * f; }
    return Math.round(1000 * (1 - l(Math.min(age + 5, 100)) / l(age))) / 10;
  }
  function less(v, b) {
    function one(x) { return Math.max(0, Math.round(10 * (x - b)) / 10); }
    return Array.isArray(v) ? [one(v[0]), one(v[1])] : one(v);
  }
  var AGE_FROM_NOTE = { "Lupus nephritis": 38 };
  function excess(n) {
    if (n.mort == null) { return null; }
    if (n.measure === "relative" || n.measure === "gbd" || n.met) {
      return { mort: n.mort, mid: n.mortMid, basis: "same" };
    }
    var b, basis;
    if (n.control != null) { b = n.control; basis = "control"; }
    else if (n.age || AGE_FROM_NOTE[n.name]) { b = background(n.age || AGE_FROM_NOTE[n.name]); basis = "lifetable"; }
    else { return { mort: null, basis: "none" }; }
    return { mort: less(n.mort, b), mid: n.mortMid != null ? less(n.mortMid, b) : null, basis: basis, minus: b,
      age: n.age || AGE_FROM_NOTE[n.name] };
  }
  (function walk(n) {
    (n.children || []).forEach(walk);
    if (!n.children) {
      var sec = SECOND[n.name];
      if (sec && sec.mort) { n.mort = sec.mort; delete n.mortMid; }
      if (sec && sec.src && n.sources) {
        n.sources = n.sources.concat([{ cite: sec.src.cite, url: sec.src.url, supports: "mortality", checked: true, quote: "" }]);
      }
      n.audit = audit(n); n.excess = excess(n);
    }
  })(tree);

  window.DISEASE_LANDSCAPE = { tree: tree, sources: SOURCES, population: POP };
})();
