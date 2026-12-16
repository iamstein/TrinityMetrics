/* Flashcards: the statistics modules.

   Each module is one list of cards. A card has a term, other names for it
   (also), a definition, an optional formula in TeX (one string, or a list
   drawn one per line), an optional left-hand side (lhs) for the first line of
   the formula, and an optional note with typical values or a worked
   number. A card shown definition-first hides the term and the other names,
   so the definition and formula must not give the term away; a left-hand
   side that names the term goes in lhs, which only the term-first face shows.

   String.raw keeps TeX backslashes single. Definitions and notes are plain
   text, with Greek letters and subscripts written as Unicode. */
(function () {
  var T = String.raw;
  var M = window.FLASHCARD_MODULES = window.FLASHCARD_MODULES || [];

  M.push({
    id: "stats-tests",
    group: "Statistics",
    title: "Hypothesis tests",
    cards: [
      {
        id: "null",
        term: "Null hypothesis, H₀",
        def: "The hypothesis a test tries to reject, usually that the drug has no effect.",
        formula: T`H_0:\ \mu_T - \mu_C = 0`,
        note: "A test either rejects H₀ or fails to reject it. Failing to reject H₀ does not show that it is true."
      },
      {
        id: "alt",
        term: "Alternative hypothesis, H₁",
        def: "The hypothesis concluded when the null is rejected, usually that the drug has an effect.",
        formula: T`H_1:\ \mu_T - \mu_C \neq 0`,
        note: "Power is computed at one assumed value under H₁, the true effect δ that the trial is sized to detect."
      },
      {
        id: "type1",
        term: "Type I error",
        also: "False positive result",
        def: "Rejecting the null hypothesis when it is true: concluding that a drug works when it does not.",
        formula: T`\text{reject } H_0 \mid H_0 \text{ true}`,
        note: "The regulator's risk, since an ineffective drug could be approved."
      },
      {
        id: "alpha",
        term: "Type I error rate, α",
        also: "Significance level; size of the test",
        def: "The probability of rejecting the null hypothesis when it is true.",
        lhs: T`\alpha =`,
        formula: T`P(\text{reject } H_0 \mid H_0 \text{ true})`,
        note: "Usually 0.05 two-sided, or 0.025 one-sided for a confirmatory trial, which rejects for the same results in the direction of benefit."
      },
      {
        id: "type2",
        term: "Type II error",
        also: "False negative result",
        def: "Failing to reject the null hypothesis when the alternative is true: missing a drug that works.",
        formula: T`\text{fail to reject } H_0 \mid H_1 \text{ true}`,
        note: "The sponsor's risk, since an effective drug could be dropped."
      },
      {
        id: "beta",
        term: "Type II error rate, β",
        def: "The probability of failing to reject the null hypothesis when the alternative is true, at an assumed true effect.",
        lhs: T`\beta =`,
        formula: T`P(\text{fail to reject } H_0 \mid H_1 \text{ true})`,
        note: "Usually 0.1 or 0.2. It depends on the true effect, the variability, the sample size and α."
      },
      {
        id: "power",
        term: "Power",
        def: "The probability of rejecting the null hypothesis when the alternative is true, at an assumed true effect.",
        formula: T`1 - \beta = P(\text{reject } H_0 \mid H_1 \text{ true})`,
        note: "Usually 80% or 90%. It rises with the true effect, the sample size and α, and falls as the variability grows."
      },
      {
        id: "pvalue",
        term: "p-value",
        def: "Assuming the null hypothesis is true, the probability of a result at least as extreme as the one observed.",
        lhs: T`p =`,
        formula: T`P\left(|Z| \ge |z_{\text{obs}}| \;\middle|\; H_0\right)`,
        note: "Reject H₀ when p < α. The p-value is not the probability that H₀ is true."
      },
      {
        id: "onesided",
        term: "One-sided test",
        def: "A test that rejects only for results in one stated direction, so the whole rejection region sits in one tail.",
        formula: T`\text{reject } H_0 \text{ when } z > z_{1-\alpha}`,
        note: "A one-sided test at 0.025 rejects for the same beneficial results as a two-sided test at 0.05."
      },
      {
        id: "test-as-diagnostic",
        term: "A trial as a diagnostic test",
        def: "Reading a trial as a test for whether the drug works, where the condition is that the drug works and a positive result is p < α.",
        formula: T`\text{sensitivity} = 1 - \beta, \qquad \text{specificity} = 1 - \alpha`,
        note: "A type I error is then a false positive, and a type II error a false negative."
      },
      {
        id: "trial-ppv",
        term: "Positive predictive value of a significant trial",
        def: "The probability that a drug with a significant result truly works, given the prior probability π that it works.",
        formula: T`\frac{(1-\beta)\,\pi}{(1-\beta)\,\pi + \alpha\,(1-\pi)}`,
        note: "With 80% power, α = 0.025 and π = 0.1, it is 0.08 / (0.08 + 0.0225) ≈ 0.78, so about one significant result in five is a false positive."
      }
    ]
  });

  M.push({
    id: "stats-estimates",
    group: "Statistics",
    title: "Estimates and sample size",
    cards: [
      {
        id: "se",
        term: "Standard error, SE",
        def: "The standard deviation of an estimate over repeated studies of the same size, which measures how precisely the study estimates it.",
        lhs: T`\text{SE}(\bar{x}) =`,
        formula: T`\frac{\sigma}{\sqrt{n}}`,
        note: "The standard deviation σ describes the spread of individual values and does not shrink with n. Quadrupling n halves the SE."
      },
      {
        id: "ci",
        term: "95% confidence interval",
        def: "An interval computed from the data by a procedure that, over repeated studies, contains the true value 95% of the time.",
        formula: T`\hat{\theta} \pm 1.96\,\text{SE}(\hat{\theta})`,
        note: "A two-sided test of θ = 0 at α = 0.05 rejects exactly when the 95% interval excludes 0."
      },
      {
        id: "z-stat",
        term: "z statistic for a difference in means",
        def: "The estimated difference between arms divided by its standard error. It has a standard normal distribution under the null hypothesis.",
        formula: T`z = \frac{\bar{x}_T - \bar{x}_C}{\sigma\sqrt{2/n}}`,
        note: "Here n is the number of subjects per arm. With σ estimated from the data it becomes a t statistic."
      },
      {
        id: "z-values",
        term: "Normal quantiles for α and power",
        def: "The standard normal values used in sample size formulas: 1.96 for two-sided α = 0.05, and 0.84 or 1.28 for 80% or 90% power.",
        formula: T`z_{0.975} = 1.96,\quad z_{0.95} = 1.645,\quad z_{0.90} = 1.28,\quad z_{0.80} = 0.84`
      },
      {
        id: "delta",
        term: "Effect size to detect, δ (delta)",
        also: "Target difference; clinically relevant difference",
        def: "The true difference between treatment and control that is assumed when computing power and sample size, usually the smallest difference that would matter to patients.",
        lhs: T`\delta =`,
        formula: T`\mu_T - \mu_C \ \text{ under } H_1`,
        note: "It is fixed before the trial, from clinical judgement and earlier studies. Sample size depends on it through δ/σ, the standardized effect size: halving δ quadruples n."
      },
      {
        id: "n-means",
        term: "Sample size per arm for comparing two means",
        def: "The number of subjects per arm needed to detect a true difference δ in means, with standard deviation σ, at two-sided level α and power 1 − β.",
        formula: T`n = \frac{2\,(z_{1-\alpha/2} + z_{1-\beta})^2\,\sigma^2}{\delta^2}`,
        note: "With α = 0.05 and 80% power, (1.96 + 0.84)² ≈ 7.8, so n ≈ 16σ²/δ² (Lehr's rule). Halving δ quadruples n."
      },
      {
        id: "expected-n",
        term: "Expected sample size, E(N)",
        also: "Average sample number, ASN",
        def: "In a design that can stop early, such as a group sequential trial, the average number of subjects the trial enrols, computed under an assumed true effect.",
        lhs: T`E(N) =`,
        formula: T`\sum_k P(\text{stop at analysis } k)\; n_k`,
        note: "Here n_k is the cumulative sample size at analysis k. It is reported under H₀ and under H₁, beside the maximum sample size. Simon's optimal two-stage phase II design is the one with the smallest E(N) under H₀."
      }
    ]
  });

  M.push({
    id: "stats-multiplicity",
    group: "Statistics",
    title: "Multiple testing",
    cards: [
      {
        id: "fwer",
        term: "Familywise error rate, FWER",
        def: "The probability of at least one type I error across a family of tests.",
        lhs: T`\text{FWER} =`,
        formula: T`1 - (1 - \alpha)^k`,
        note: "The formula holds for k independent tests with every null true. Twenty tests at α = 0.05 give FWER ≈ 0.64."
      },
      {
        id: "bonferroni",
        term: "Bonferroni correction",
        def: "Testing each of k hypotheses at level α/k, which keeps the familywise error rate at or below α.",
        formula: T`\text{reject } H_i \text{ when } p_i \le \frac{\alpha}{k}`,
        note: "It holds for any correlation between the tests, and is conservative when they are correlated."
      },
      {
        id: "holm",
        term: "Holm procedure",
        def: "Order the p-values from smallest to largest, compare the i-th smallest with α/(k − i + 1), and stop at the first that fails.",
        formula: T`p_{(i)} \le \frac{\alpha}{k - i + 1}`,
        note: "It controls the familywise error rate at α, and rejects every hypothesis Bonferroni rejects, sometimes more."
      },
      {
        id: "fixed-sequence",
        term: "Fixed-sequence testing",
        also: "Hierarchical testing",
        def: "Testing hypotheses in a prespecified order, each at the full α, and stopping at the first that is not rejected.",
        note: "Common for a primary endpoint followed by key secondary endpoints. A secondary endpoint is tested only if everything before it was rejected."
      },
      {
        id: "fdr",
        term: "False discovery rate, FDR",
        def: "The expected proportion of false positives among the hypotheses rejected, with V false rejections out of R rejections.",
        lhs: T`\text{FDR} =`,
        formula: T`E\!\left[\frac{V}{\max(R, 1)}\right]`,
        note: "It suits screening many hypotheses, such as genes or biomarkers. For a single diagnostic test the matching quantity is FP / (TP + FP) = 1 − PPV."
      },
      {
        id: "bh",
        term: "Benjamini–Hochberg procedure",
        def: "Order the k p-values, find the largest i with p₍ᵢ₎ ≤ (i/k)q, and reject that hypothesis and every one with a smaller p-value.",
        formula: T`p_{(i)} \le \frac{i}{k}\,q`,
        note: "It controls the false discovery rate at q for independent tests."
      }
    ]
  });

  M.push({
    id: "stats-diagnostic",
    group: "Statistics",
    title: "Diagnostic tests",
    cards: [
      {
        id: "tp",
        term: "True positive, TP",
        def: "A positive test result in someone who has the condition.",
        note: "In a trial, a significant result for a drug that works."
      },
      {
        id: "fp",
        term: "False positive, FP",
        def: "A positive test result in someone who does not have the condition.",
        note: "In a trial, a significant result for a drug that does not work, which is a type I error."
      },
      {
        id: "tn",
        term: "True negative, TN",
        def: "A negative test result in someone who does not have the condition.",
        note: "In a trial, a nonsignificant result for a drug that does not work."
      },
      {
        id: "fn",
        term: "False negative, FN",
        def: "A negative test result in someone who has the condition.",
        note: "In a trial, a nonsignificant result for a drug that works, which is a type II error."
      },
      {
        id: "sens",
        term: "Sensitivity",
        also: "True positive rate; recall",
        def: "Of those who have the condition, the fraction who test positive.",
        formula: T`\frac{\text{TP}}{\text{TP} + \text{FN}} = P(T^+ \mid D^+)`,
        note: "A highly sensitive test rarely misses the condition, so a negative result rules it out."
      },
      {
        id: "spec",
        term: "Specificity",
        also: "True negative rate",
        def: "Of those who do not have the condition, the fraction who test negative.",
        formula: T`\frac{\text{TN}}{\text{TN} + \text{FP}} = P(T^- \mid D^-)`,
        note: "A highly specific test rarely flags the healthy, so a positive result rules the condition in."
      },
      {
        id: "fpr",
        term: "False positive rate",
        def: "Of those who do not have the condition, the fraction who test positive.",
        formula: T`\frac{\text{FP}}{\text{FP} + \text{TN}} = 1 - \text{specificity}`,
        note: "For a trial read as a diagnostic test, this is α."
      },
      {
        id: "fnr",
        term: "False negative rate",
        def: "Of those who have the condition, the fraction who test negative.",
        formula: T`\frac{\text{FN}}{\text{FN} + \text{TP}} = 1 - \text{sensitivity}`,
        note: "For a trial read as a diagnostic test, this is β."
      },
      {
        id: "ppv",
        term: "Positive predictive value, PPV",
        also: "Precision",
        def: "Of those who test positive, the fraction who have the condition.",
        formula: [
          T`\frac{\text{TP}}{\text{TP} + \text{FP}} = P(D^+ \mid T^+)`,
          T`= \frac{\text{Se}\cdot p}{\text{Se}\cdot p + (1 - \text{Sp})(1 - p)}`
        ],
        note: "It depends on the prevalence p. A test with 90% sensitivity and specificity, at 1% prevalence, has PPV ≈ 0.009 / (0.009 + 0.099) ≈ 8%."
      },
      {
        id: "npv",
        term: "Negative predictive value, NPV",
        def: "Of those who test negative, the fraction who do not have the condition.",
        formula: [
          T`\frac{\text{TN}}{\text{TN} + \text{FN}} = P(D^- \mid T^-)`,
          T`= \frac{\text{Sp}\cdot(1 - p)}{\text{Sp}\cdot(1 - p) + (1 - \text{Se})\,p}`
        ],
        note: "It also depends on the prevalence p, and is close to 1 when the condition is rare: 99.9% for the 90%-and-90% test at 1% prevalence."
      },
      {
        id: "prev",
        term: "Prevalence",
        def: "The fraction of the tested population who have the condition, before any test result is known.",
        lhs: T`p =`,
        formula: T`\frac{\text{TP} + \text{FN}}{N}`,
        note: "Also called the pre-test probability. PPV falls and NPV rises as it falls."
      },
      {
        id: "accuracy",
        term: "Accuracy",
        def: "The fraction of all test results that are correct.",
        formula: T`\frac{\text{TP} + \text{TN}}{N}`,
        note: "It depends on prevalence. At 1% prevalence, a test that calls everyone negative is 99% accurate and finds no one."
      },
      {
        id: "lrpos",
        term: "Positive likelihood ratio, LR+",
        def: "How much more likely a positive result is in someone with the condition than in someone without it.",
        lhs: T`\text{LR}^+ =`,
        formula: T`\frac{\text{sensitivity}}{1 - \text{specificity}}`,
        note: "Post-test odds = pre-test odds × LR+. Above 10 is strong evidence for the condition."
      },
      {
        id: "lrneg",
        term: "Negative likelihood ratio, LR−",
        def: "How likely a negative result is in someone with the condition, relative to someone without it.",
        lhs: T`\text{LR}^- =`,
        formula: T`\frac{1 - \text{sensitivity}}{\text{specificity}}`,
        note: "Below 0.1 is strong evidence against the condition."
      },
      {
        id: "roc",
        term: "ROC curve",
        also: "Receiver operating characteristic curve",
        def: "Sensitivity plotted against 1 − specificity as the threshold for calling a result positive moves from strict to lenient.",
        note: "A useless test lies on the diagonal. A better test bows toward the top left corner."
      },
      {
        id: "auc",
        term: "Area under the ROC curve, AUC",
        also: "C statistic",
        def: "The probability that a randomly chosen person with the condition scores higher than a randomly chosen person without it.",
        lhs: T`\text{AUC} =`,
        formula: T`P(X_{D^+} > X_{D^-})`,
        note: "0.5 is chance and 1 is perfect separation."
      },
      {
        id: "youden",
        term: "Youden's J",
        def: "Sensitivity plus specificity minus one, often maximized to choose a threshold.",
        lhs: T`J =`,
        formula: T`\text{Se} + \text{Sp} - 1`,
        note: "J is 0 for a test no better than chance and 1 for a perfect test."
      }
    ]
  });

  M.push({
    id: "stats-effects",
    group: "Statistics",
    title: "Treatment effects",
    cards: [
      {
        id: "arr",
        term: "Absolute risk reduction, ARR",
        also: "Risk difference",
        def: "The event risk on control minus the event risk on treatment.",
        lhs: T`\text{ARR} =`,
        formula: T`p_C - p_T`,
        note: "A fall from 2% to 1% is an ARR of 0.01, or one percentage point."
      },
      {
        id: "rr",
        term: "Relative risk, RR",
        also: "Risk ratio",
        def: "The event risk on treatment divided by the event risk on control.",
        lhs: T`\text{RR} =`,
        formula: T`\frac{p_T}{p_C}`,
        note: "A fall from 2% to 1% is an RR of 0.5."
      },
      {
        id: "rrr",
        term: "Relative risk reduction, RRR",
        def: "The fraction of the control risk that treatment removes.",
        lhs: T`\text{RRR} =`,
        formula: T`1 - \text{RR} = \frac{p_C - p_T}{p_C}`,
        note: "A fall from 2% to 1% and a fall from 40% to 20% are both an RRR of 50%, with ARRs of 1 and 20 percentage points."
      },
      {
        id: "nnt",
        term: "Number needed to treat, NNT",
        def: "The number of patients who must be treated to prevent one event.",
        lhs: T`\text{NNT} =`,
        formula: T`\frac{1}{\text{ARR}}`,
        note: "An ARR of 0.01 gives NNT = 100. It is rounded up to a whole patient."
      },
      {
        id: "or",
        term: "Odds ratio, OR",
        def: "The odds of the event on treatment divided by the odds on control.",
        lhs: T`\text{OR} =`,
        formula: T`\frac{p_T/(1 - p_T)}{p_C/(1 - p_C)}`,
        note: "Close to the relative risk when the event is rare, and farther from 1 than it otherwise. Logistic regression estimates it."
      },
      {
        id: "hr",
        term: "Hazard ratio, HR",
        def: "The instantaneous event rate on treatment divided by the rate on control, assumed constant over time under proportional hazards.",
        lhs: T`\text{HR} =`,
        formula: T`\frac{h_T(t)}{h_C(t)}`,
        note: "Cox regression estimates it. HR = 0.75 means a 25% lower event rate at every time point."
      },
      {
        id: "ni",
        term: "Non-inferiority trial",
        def: "A trial designed to show that a new treatment is worse than the control by less than a prespecified margin M.",
        formula: T`\text{upper bound of the 95\% CI for } (\theta_C - \theta_T) < M`,
        note: "Here a higher θ is better. The test is one-sided at 0.025, which is the upper bound of a two-sided 95% interval."
      },
      {
        id: "be",
        term: "Average bioequivalence",
        def: "Two formulations count as equivalent when the 90% CI for the ratio of geometric means of AUC and of Cmax lies within 80% to 125%.",
        formula: T`0.80 \le \exp\!\left(\bar{d} \pm t_{0.95,\,\nu}\,\text{SE}(\bar{d})\right) \le 1.25`,
        note: "Here d̄ is the mean of log test − log reference. This is two one-sided tests (TOST), each at α = 0.05. The limits are symmetric on the log scale, since ln 0.8 = −ln 1.25."
      }
    ]
  });
})();
