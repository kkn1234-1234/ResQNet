# ResQNet
Intelligent Disaster Response and Real-Time Emergency Resource Management Platform

Marla Karthikeyan
Full Stack Application Development, Project 42
18 December 2026

## Abstract
Two operators can open the same list of available teams and approve conflicting assignments. ResQNet tests how a shared incident queue, human verification and database constraints handle that race in a classroom simulation. Its central requirement is that at most one active incident can hold a given team.

In a concurrent test, exactly one approval succeeded. Browser tests demonstrated synchronization across two signed-in sessions and recovery of an offline report. Four known duplicate pairs were detected in an eight-pair exercise, alongside two false flags. Those results support retaining officer review before a merge. Synthetic model scores and local response times do not establish effectiveness in a disaster.

@dashboard.png|Figure 1. The command centre shows fictional reports and capacity at the time of the browser test.
%
# 1. Problem, objectives and scope
## Existing system
The supplied prototype represents the entire exercise as a single SQLite JSON row. Its Python HTTP handler serializes writes using a database lock. A version mismatch forces the operator to refresh. This approach protects the six-team exercise, but a change anywhere can invalidate an unrelated decision. The prototype also lacks authenticated identities.

## Proposed system
The expanded project separates original reports, working incidents and assignments. Each decision belongs to an authenticated user. One incident can have several historical assignments, while its active assignment remains unique. The browser requests current state after committed changes. As Figure 1 illustrates, the operator sees reports and the capacity available to address them in one place.

## Objectives and feasibility
The first objective is transactional correctness during concurrent approvals. The second is reliable intake when connectivity drops. The third is a measurable comparison of text matching, team allocation and demand forecasting. A local installation requires no purchased API, and the original Python exercise remains independently runnable.

The project uses generated data around Vijayawada, Guntur and neighboring areas. It accepts fictional training records and optional coordinates. It has no public alert channel, emergency dispatch interface or payment processor. A participant study would be required to establish whether the interface improves human assignment speed.

## Organization of the submission
Chapters 2 and 3 describe the application and its invariants. Chapters 4 through 6 examine model and allocation behavior. Chapters 7 and 8 report verification, operating limits and next steps. The accompanying diagram archive contains editable Graphviz sources and scalable SVG renders.
%
# 2. Application and data architecture
## Interaction model
React Router supplies the public and authenticated routes. TanStack Query fetches the exercise state and the detail of the selected report. A committed server transaction triggers a WebSocket refresh signal. If the socket becomes unavailable, the client retries the connection and periodically fetches state. The browser shows the connection mode.

The service worker precaches the built application, fonts and schematic map. It excludes API responses. IndexedDB stores unconfirmed reports under the current account. A successful retry removes a pending entry. The command table records an account, request key, content fingerprint and original result, so a retry cannot quietly change the report.

## Service boundaries
Spring Security verifies opaque session cookies and reads the role grants. Spring MVC controllers route requests to case management and logistics services. JDBC uses bound parameters for data values. Spring Data JPA persists audit records. Spring transactions coordinate both access paths [1]. A separate FastAPI process handles model inference and forecast requests. When advice is unavailable, manual review can continue.

## Data model
Flyway initializes 40 application tables. The PostgreSQL profile adds a geography point and a spatial index. The distance filter uses ST_DWithin with metres [2]. The embedded H2 profile computes Haversine distances. The data dictionary and ER diagram describe the concrete keys and references.

Table 1. Selected persistence rules and their effects
|Record|Enforced rule|
|Incident|The supplied edit version must match the locked row.|
|Assignment|Active team and case identifiers are independently unique.|
|Batch|Reserved units stay between zero and physical stock.|
|Shelter|Occupancy stays within capacity, including concurrent updates.|
|Command|A repeat key with different content receives a conflict.|
%
# 3. Review and relief operations
## Intake and resolution
A citizen records a description, severity, service and location. Officers move a report into verification, then verify it and place it in the waiting queue. A dispatcher approves a qualified team. A dispatcher or appropriate team leader starts work and records resolution. A reviewer can close or reopen a case. Figure 2 shows the original text beside the review actions.

@incidents-11440.png|Figure 2. The report view separates available advice from an authorized decision.

## Resource commitments
An inventory manager records a lot and an optional expiry date. Reserving stock reduces the quantity that can be issued, without removing physical units. A transfer debits and credits compatible batches together. Resolution releases outstanding holds. A shelter manager checks fictional groups in only when there is room for the entire group.

A volunteer can accept or reject a task offer and record progress through checkout. Verified organizations run material campaigns and record distribution destinations. Receipts describe simulated contributions. Users with messaging permission can exchange updates in shared training channels.
%
# 4. Matching and human review
## Duplicate evidence
The candidate score is 0.30 times exp(-distance in km / 4), plus 0.20 times exp(-elapsed hours / 18), plus 0.30 times binary token cosine similarity, plus 0.20 for the same category. Closed, resolved and merged cases are excluded. The default review threshold is 0.57. This score ranks evidence and has no probabilistic interpretation.

The eight controlled pairs deliberately include paraphrases and independent events that share location or wording. Table 2 shows why a higher hit rate needs a human safeguard. A reviewer can retain separate records, link them, merge eligible cases or undo the decision. Original reports and incident history survive a reversal.

Table 2. Pair decisions for four related and four unrelated examples
|Method|True flags|False flags|Misses|Correct exclusions|
|Exact text|1|1|3|3|
|Weighted score|4|2|0|2|

## Model training
The generator combines nine disaster categories with three severity levels. Each split has distinct incident and urgency phrases. It creates 972 training, 108 validation and 108 test reports. A TF-IDF vectorizer fits unigrams and bigrams using only the training split. Separate logistic models estimate category and severity. Advice includes the highest positive feature contributions, a mapped resource suggestion and the version tfidf-42-v1.

Table 3. Macro averages on the held-out synthetic English test set
|Model|Precision|Recall|F1|
|Category keyword baseline|0.124|0.167|0.097|
|Category classifier|1.000|1.000|1.000|
|Severity classifier|0.991|0.991|0.991|

The shared vocabulary and regular templates simplify this task. Unfamiliar language, spelling variants and noisy field reports can behave differently. Either probability below 0.55 prompts review. All advice remains optional regardless of confidence.
%
# 5. Resource allocation experiment
## What did the comparison measure?
Six available teams faced a fixed set of 20 generated requests. The experiment used seed 42 and ran each strategy 100 times. It filtered service compatibility and capacity before assigning at most one report to each team. Priority points range from one to three. The list-order strategy represents a manual list scan in software. Human decision time remains unmeasured.

Table 4. Median outcomes for one synthetic demand configuration
|Method|Points|Total km|Elapsed ms*|
|List order|13|173.10|0.098|
|Random|13|149.42|0.128|
|Nearest|13|123.97|0.137|
|Weighted|14|147.23|0.150|
|Minimum cost|15|146.04|0.232|

*Elapsed algorithm time measured with a high-resolution monotonic clock, including scheduling overhead. The distance approximation uses local planar scaling. The application itself uses Haversine distance.

@../../experiments/results/allocation.png|Figure 3. Total priority served and estimated distance reveal a trade-off across selection rules.

The minimum-cost comparison used a rectangular assignment matrix with dummy choices and a priority reward. It earned two more points than nearest selection while adding about 22 km. Every strategy used all six teams once and left 14 reports waiting. Skipping a busy candidate did not count as a duplicate allocation. Only a human can approve a simulated assignment. The comparison does not demonstrate improved real-world response times.
%
# 6. Demand forecasts and local performance
## Chronological evaluation
The application aggregates 60 daily UTC observations for incident counts, inventory consumption, food, water, occupancy and task offers. A seven-day moving average provides the baseline. Ridge regression fits the previous seven observations and refits as each new day becomes available. Evaluation covers the last quarter of target days, with training always preceding the target [3].

A separate experiment used a 90-day series with trend, weekly seasonality and bounded random noise. The final 21 target days gave the results in Table 5. These numbers describe the generated series. The live dashboard recomputes its own results. Its range uses the recent 90th percentile of absolute error, without a coverage guarantee.

Table 5. Forecast errors on the controlled series
|Method|MAE|RMSE|sMAPE|
|Moving average|4.606|5.384|7.96%|
|Ridge regression|0.998|1.181|1.71%|

@../../experiments/results/validation.png|Figure 4. The left panel compares predictions with held-out observations. The right panel shows local response times.

## Read benchmark
After six warm-up calls, four workers made 120 authenticated state reads against a local PostGIS exercise containing 48 incidents. The run lasted 0.940 seconds. Throughput was 127.71 reads per second, with a median of 30.54 ms and a 95th percentile of 48.20 ms. The short loopback test excludes internet latency and concurrent writes. It provides no production capacity estimate.
%
# 7. Verification and operating controls
## What the checks established
The preserved legacy suite passed five tests. Twelve H2 and thirteen PostGIS checks exercised permissions, idempotency and lifecycle rules. Two Mockito tests checked alert recipients and denied stock changes. The concurrent test created two ready incidents and offered the same team to both. It required exactly one success and confirmed that resolution freed the team. The PostGIS run also exercised the larger seed with at least 1,000 reports.

Five AI tests covered phrase separation, validation, metrics and forecasts. Seven component tests included expiry, capacity and assignment timing. Chrome exercised all ten roles across 24 routes, including permission denials. Other checks covered forms, live and offline recovery, exports, QR decoding and replay. The API audit exercised 40 command types.

## Failures and corrections
The first integrated forecast and classification calls failed when the Java client attempted an unsupported HTTP upgrade. Forcing HTTP/1.1 restored both calls. The original local basemap left gray margins. An extended schematic and fractional zoom filled the available panel. A host port conflict moved Prometheus to 19091. The rebuilt stack and the monitoring target were checked again.

## Account and operational safeguards
A registration requires a local mailbox confirmation and administrator approval. BCrypt protects passwords. Opaque session tokens rotate on refresh. A separate REST exercise checked reset, logout, TOTP, protected downloads, role boundaries, volunteer completion and relief distribution. The restart probe read the previously created report and obtained a new model response.

The demo uses public fictional credentials and trusted local users. Code-based role checks protect operations, but shared operational snapshots and channels are too broad for private casework. A production design must narrow read access and review personal data retention. Uploaded files require additional scanning before operational use.
%
# 8. Conclusions and references
## Interpretation
The implementation demonstrates consistent assignment and capacity checks in a reproducible exercise. The duplicate comparison in Table 2 shows the risk of automatically combining reports. The allocation results in Table 4 show that serving more urgent cases can increase distance. Both findings support a workflow in which staff make the final decision.

## Limits and future work
The map is schematic. A path has no verified travel or safety meaning. Forecast histories are sparse and the classifier uses synthetic English phrases. Telugu and Hindi navigation and reporting labels require native-speaker review and wider coverage. The simulator compares aggregate demand and two site allocation policies. Replay uses report creation windows and individual timeline events. Historical maps use the current severity and team base.

Next, recruit consenting participants for the proposal’s paired study. Present identical groups of twenty fictional reports in alternate tool order. Record time to assignment, conflicts, missed pairs and unresolved cases. Report participant count and uncertainty separately from the algorithm benchmark. No participant evidence was collected for this release.

## Technical references
Project brief, Full Stack Application Development, item 42, page 7. ResQNet proposal, pages 1 and 2. Both were supplied with the project.

[1] Spring Framework. Using @Transactional. https://docs.spring.io/spring-framework/reference/data-access/transaction/declarative/annotations.html

[2] PostGIS. ST_DWithin. https://postgis.net/docs/ST_DWithin.html

[3] Scikit-learn. TimeSeriesSplit, chronological validation principles. https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html

Provider contracts reviewed for the optional source panel include Open-Meteo Weather Forecast API, https://open-meteo.com/en/docs and NASA Earth Observatory Natural Event Tracker version 3, https://eonet.gsfc.nasa.gov/docs/v3. Microsoft Planetary Computer supplies the Sentinel-2 L2A collection metadata. The demonstrated profile uses local fallbacks.
