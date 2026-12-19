# Exercise guide

## Ten-minute demonstration

1. Minute 0 to 1. Open two browser profiles. Sign in as admin and officer. Point out the simulation label, account scope and live indicator. Use fictional details only.
2. Minutes 1 to 3. Create a high-priority flood in Guntur for three people. Request a rescue boat. Enter “River water rising near the bridge, people stranded”. Pick a point and request classification. Read the contributing terms, override if appropriate and submit. Find the new ID in the second profile.
3. Minutes 3 to 4. Submit a similar report at the same point. Compare candidate score and original descriptions. Keep separate if uncertain. To demonstrate merge and undo, verify both, merge from the source and undo on the source timeline.
4. Minutes 4 to 6. Progress the first report through verification and Awaiting Assignment. Review workload and distance, select a qualified team and explicitly approve. Confirm the team now appears busy. Start work.
5. Minutes 6 to 7. Reserve two units of an available batch for the case. Offer the demo volunteer a task and accept it from the volunteer profile. Finish the field steps and download a certificate.
6. Minutes 7 to 8. Attempt to check in seven people at the first freshly seeded shelter. Only six places are free. Observe rejection, check in a group of six and check out.
7. Minutes 8 to 9. Resolve the case and confirm the reservation and team release. Download the performance table. Change the map radius and compare scenario demand.
8. Minutes 9 to 10. In the production preview, disconnect one browser through its network controls. Submit a fictional report, observe pending status, reconnect and verify one server record. Discuss why validation with field data and a human timing study remain necessary.

## Five-minute presentation script

**0 to 1 minute.** Imagine that two coordinators are looking at the same available rescue team. Each has a different urgent report. If both act on the same screen state, we need the database to decide which assignment succeeds. Project 42 began as a small flood exercise. ResQNet now lets us test this situation in a shared simulation.

**1 to 2 minutes.** Follow the report from the browser to Spring Boot. The user signs in with a role, and that role determines what the server accepts. A report remains visible for review. A model can suggest a category and severity. The operator sees which terms mattered and may correct the suggestion. A nearby report remains a candidate until someone reviews both sources.

**2 to 3 minutes.** The officer verifies the case, then a dispatcher selects a team. The server checks the current version, locks the records and validates the team’s service and capacity. The first valid assignment commits. The competing request cannot reuse the same active team. A notification tells other browsers to reload. Stock and shelter transactions follow the same principle of checking capacity at the moment of change.

**3 to 4 minutes.** In our small duplicate exercise, matching found all four true pairs but also flagged two independent reports. This trade-off explains the need for human review. In the allocation experiment, all six teams were used and fourteen requests still waited. The minimum-cost strategy served more weighted priority points, while the nearest-team rule traveled a shorter estimated distance. The best choice depends on the objective.

**4 to 5 minutes.** The browser test followed one report through resolution, and another test disconnected a browser until a pending report could synchronize. The model scores and load test come from generated data on one machine. They tell us that the software runs under these conditions. To establish whether coordinators work faster, we would alternate the same twenty cases between a spreadsheet and this application, record time and errors, and ask participants where the interface contributed to mistakes. The exercise sends no public warnings or real dispatches.

## Portfolio wording

**Résumé.** Built a React and Spring Boot simulation for disaster response with PostGIS, transactional team allocation, WebSocket updates, offline reporting and explainable scikit-learn predictions. Tested concurrent approvals and multi-session workflows in Chrome.

**Repository.** ResQNet is an academic emergency coordination simulator with a role-aware dashboard, relief inventory, shelter capacity tracking and reproducible ML experiments.
