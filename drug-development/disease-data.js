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
              seer("Non-Hodgkin lymphoma", "nhl", 872940, 74.3,
                [["Stage I", 21, 87.6], ["Stage II", 15, 79.7], ["Stage III", 17, 74.0], ["Stage IV", 37, 63.6]], 68),
              seer("Hodgkin lymphoma", "hodg", 240775, 89.3,
                [["Stage I", 13, 92.7], ["Stage II", 38, 95.4], ["Stage III", 19, 87.7], ["Stage IV", 25, 82.8]], 38),
              seer("Multiple myeloma", "mulmy", 202793, 63.7, null, 69),
              seer("Acute myeloid leukemia", "amyl", 83311, 33.4, null, 70),
              seer("Chronic lymphocytic leukemia", "clyl", 235781, 90.2, null, 71),
              seer("Chronic myeloid leukemia", "cmyl", 76692, 71.1, null, 67),
              seer("Acute lymphocytic leukemia", "alyl", 126118, 73.2, null, 18)
            ]
          }
        ]
      },
      {
        name: "Interstitial lung disease", cat: "ild",
        children: [
          {
            name: "Idiopathic pulmonary fibrosis (IPF)", short: "IPF",
            prev: [34.4e-5 * POP, 67.1e-5 * POP], mort: [50, 70], measure: "allcause",
            src: ["fan2026", "chen2021"],
            note: "Prevalence is the age- and sex-adjusted range across case definitions in US claims, " +
              "34.4 to 67.1 per 100,000. Mortality is derived from the median survival of 3 to 5 years " +
              "that Fan and colleagues cite, assuming a constant death rate; the Shanghai cohort's IPF " +
              "group had 43.9% 5-year survival, or 56% mortality, inside that range."
          },
          {
            name: "Progressive pulmonary fibrosis, any cause",
            mort: [42, 52], measure: "allcause",
            src: ["denmark2026", "chen2021"],
            note: "Fibrotic ILD of any cause that progresses despite treatment. The Danish cohort reports " +
              "58% 5-year survival with PPF, and the Shanghai cohort 48.1% with progressive fibrosing ILD. " +
              "No US prevalence estimate was found."
          },
          {
            name: "Autoimmune (SARD) ILD",
            children: [
              {
                name: "SARD-ILD, all",
                prev: [43.4e-5 * POP, 46.7e-5 * POP],
                src: ["martins2026"],
                note: "Interstitial lung disease with a systemic autoimmune rheumatic disease, also called " +
                  "connective tissue disease ILD (CTD-ILD). Prevalence of 43.4 to 46.7 per 100,000 in two " +
                  "US claims databases. Mortality depends on the disease and on progression; see below."
              },
              {
                name: "Progressive SARD-ILD", short: "Progressive SARD-ILD",
                prev: [0.23 * 43.4e-5 * POP, 0.40 * 46.7e-5 * POP], mort: [37, 38], measure: "allcause",
                src: ["nerea2026", "chen2021", "martins2026"],
                note: "Prevalence is derived: 23 to 40% of autoimmune ILD meets progressive pulmonary " +
                  "fibrosis criteria (cited by the NEREA registry), applied to the SARD-ILD prevalence. " +
                  "Mortality: the NEREA registry reports 63% all-cause 5-year survival, and the Shanghai " +
                  "cohort 62.3% for progressive CTD-ILD with IPAF."
              },
              {
                name: "Rheumatoid arthritis ILD",
                mort: [34.4, 43.5], mortMid: 39.0, measure: "allcause",
                src: ["hyldgaard2017", "denis2022"],
                note: "Danish population-based cohort: 39.0% 5-year mortality (95% CI 34.4 to 43.5), " +
                  "against 18.2% in rheumatoid arthritis without ILD. In a Belgian cohort, 54% of RA-ILD " +
                  "was progressive. No US prevalence estimate was read."
              }
            ]
          }
        ]
      }
    ]
  };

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
    tree.children.push({ name: "Other chronic diseases (GBD)", cat: "other", children: groups });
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
    },
    fan2026: {
      cite: "Fan Y, Bao H, Pimple P, Olson AL, Nathan SD. Incidence rate and prevalence of idiopathic pulmonary fibrosis in the United States 2017–2022. Ann Am Thorac Soc 2026;23(2):208–218.",
      url: "https://doi.org/10.1513/AnnalsATS.202503-262OC", checked: "read"
    },
    chen2021: {
      cite: "Chen X, Guo J, Yu D, Jie B, Zhou Y. Predictors of mortality in progressive fibrosing interstitial lung diseases. Front Pharmacol 2021;12:754851. Single centre, Shanghai.",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC8546258/", checked: "read"
    },
    nerea2026: {
      cite: "Vadillo C, et al. Survival and immunomodulatory therapy in autoimmune disease-associated progressive pulmonary fibrosis: a multicentre registry (NEREA). Rheumatology 2026;65(11):keag606. Madrid, 158 patients.",
      url: "https://academic.oup.com/rheumatology/article/65/11/keag606/9003581", checked: "summary"
    },
    denmark2026: {
      cite: "Progressive pulmonary fibrosis in fibrotic interstitial lung disease: a Danish cohort study. ERJ Open Res 2026;12(6):00476-2026.",
      url: "https://publications.ersnet.org/content/erjor/12/6/00476-2026", checked: "summary"
    },
    martins2026: {
      cite: "Martins D, et al. Incidence and prevalence of connective tissue disease (CTD)-associated interstitial lung disease in the United States. Clin Rheumatol 2026. PMID 42909770.",
      url: "https://pubmed.ncbi.nlm.nih.gov/42909770/", checked: "summary"
    },
    hyldgaard2017: {
      cite: "Hyldgaard C, et al. A population-based cohort study of rheumatoid arthritis-associated interstitial lung disease: comorbidity and mortality. Ann Rheum Dis 2017;76(10):1700–1706.",
      url: "https://ard.bmj.com/content/76/10/1700", checked: "summary"
    },
    denis2022: {
      cite: "Denis A, et al. Progressive fibrosing interstitial lung disease in rheumatoid arthritis: a retrospective study. Front Med 2022;9:1024298. Single centre, Liège.",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9748274/", checked: "read"
    }
  };

  window.DISEASE_LANDSCAPE = { tree: tree, sources: SOURCES, population: POP };
})();
