# Software requirements specification

## Purpose and scope

ResQNet supports instructors and students exercising fictional emergency coordination. The software must make the report, available resources and operator decision visible to authorized roles. Public alerting, payment processing and real deployment are excluded. REQUIREMENTS.md assigns identifiers to the supplied master brief and records evidence.

## Actors and functional requirements

FR-01. A registrant supplies a fictional identity, password and role. Verification through a local code precedes administrator approval. Every protected write requires a session, a custom request header and the relevant server-side authorization.

FR-02. A reporter selects a category and severity, describes the need, records affected people and provides a point. The server generates the identifier and timestamp. Original text must remain available after review. Only an authorized viewer can retrieve an uploaded file.

FR-03. An officer verifies cases and decides duplicate relationships. A dispatcher must explicitly approve assignments. A team leader may update an active case for a team to which they belong. Stale versions and invalid transitions must fail without changing the record.

FR-04. Stock managers maintain depots and batches. Reservations cannot exceed on-hand quantities. Transfers must commit both entries together. Shelter group admission requires enough free places. A pending volunteer task cannot coexist with another active offer for the same person.

FR-05. Organization verification precedes material campaigns. Contributions record quantities and a destination when distributed. A receipt must identify itself as simulated.

FR-06. Users can inspect exercise events, relevant notifications, location layers and computed operational metrics. Team channels require membership or coordination rights. Task progress must retain the recorded steps. The simulator compares sequential and proportional site allocations without changing live inventory or beds. Analysts can inspect aggregate outcomes without approval rights.

FR-07. AI classification provides confidence, model identity, reasons and a resource suggestion. Inference failure must leave manual reporting available. Forecasts compare recent history against a baseline with out-of-time validation.

FR-08. A disconnected report stays pending until the server acknowledges its unique request key. Conflicting content cannot reuse the same key. Real-time event loss must fall back to periodic synchronization.

## Non-functional requirements

NFR-01. Use relational constraints, bound parameters and transactional write paths. Prevent negative stock, team double booking and occupancy overflow even when concurrent calls compete.

NFR-02. Provide keyboard-accessible controls, labels, responsive layouts and visible request status. The target languages are English, Telugu and Hindi. The latter two remain partial and unreviewed.

NFR-03. Limit sensitive browser caching. Retain a decision trail. Default to offline-capable maps, local notifications and synthetic data. Exclude database files and secret material from submissions.

NFR-04. Provide reproducible local deployment, first-run migration, metrics, automated tests and an archive integrity check. The short local latency measurement is descriptive. No operational service level is asserted.

## Acceptance procedure

Exercise the twenty checks in TEST_RESULTS.md. Run both database profiles, inspect the named limitations and compare the recorded outputs with the assignment brief. Critical acceptance depends on authorized human control, persistent reports, explicit error handling and reproducibility.
