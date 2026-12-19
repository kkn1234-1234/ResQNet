# Model card and experiment protocol

## Intended use

tfidf-42-v1 suggests a category and severity for an English exercise report. It never validates a public emergency or chooses a team. The model maps a category to a fixed resource suggestion. Class probabilities are model outputs without external calibration. A maximum probability below 0.55 on either prediction sets review to true.

## Data and reproduction

Run python ai-service/model.py in the project environment. The generator combines six training phrases per target with disjoint pairs of validation and test phrases. For each of nine categories and three severity levels, the training set has 36 combinations and each held-out set has four. The corpus contains 1,188 synthetic texts. Random seed 42 fixes order. TF-IDF fits only the training text, using unigrams and bigrams. Logistic regression uses C=7. The service retrains on startup to avoid loading untrusted serialized models.

The resulting metrics.json contains class-specific precision, recall, F1, support and confusion matrices in the recorded label order. The keyword rule tests literal category names and defaults to Other natural disasters. This weak baseline makes the comparison easier. Near-perfect scores reflect the artificial templates. No multilingual or real incident validation was performed.

## Forecast and operations experiments

The forecast endpoint fits seven autoregressive lags with ridge penalty 5 on expanding historical windows. The final quarter is evaluated one day ahead. Missing activity is treated as zero. An exploratory range uses the 90th percentile of absolute holdout errors. This is a descriptive range with no guaranteed coverage. Consumption represents recorded issues and requests, volunteer demand counts recorded offers from task_events and occupancy follows group arrival and departure.

The evaluation script creates eight duplicate examples and a base record through the actual matching endpoint. It also evaluates a fixed set of twenty synthetic cases with six teams. List order is a software proxy for a manual scan. A collision counts an actual repeated allocation. All five strategies produced zero collisions. The four sequential methods separately record the number of busy candidates skipped during the scan. Matrix matching has no such scan. This implementation does not measure human errors. The estimated distances use a local planar approximation in the experiment. A fresh dataset can change workload and timing. Record sampling conditions when comparing results.

See experiments/results/observations.json for raw inputs, allocation choices and timings. The ninety-day simulated demand curve includes weekly seasonality and drift. The final project report reproduces the measured comparisons. No paid or private source is used.
