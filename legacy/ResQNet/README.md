# ResQNet | Project 42
Local flood exercise for a single trusted computer. No real reports, personal data or public deployment. No sign-in or external dispatch.

## Launch
Extract the ZIP first. Use Python 3.10+ with SQLite. No pip installs.
On Windows double-click Start.bat or run py -3 server.py from this folder.
On macOS/Linux run python3 server.py. Open http://127.0.0.1:8042 in a modern browser if needed. Keep the terminal open. Ctrl+C stops the server. Opening index.html directly will not work.
Run python -m unittest -v for tests using temporary databases.

## Review demo
1. Open two tabs at the same local address. Reset the exercise to start with four open reports and six available teams. Reset erases the current exercise history.
2. Choose New report and select East Bank and Rescue. Point out the possible duplicate warning. Change to North Park, keep Rescue and Critical, enter "Exercise group waiting at community hall" and submit.
3. Review the suggested North Park team, approve it, and watch the second tab update in about two seconds. Five teams remain available. Click East Bank to see that only the other rescue team is offered.
4. Click All zones, filter Assigned, select North Park and mark resolved. Filter Resolved to see it. Six teams are available again. Refresh and check history.
5. Explain that zone and service matching produces false positives and distance on a diagram cannot measure travel time. The operator can override ranking. All counters except the queue are district-wide.

## Design
index.html contains the interface, schematic SVG and ranking. server.py serves the page, GET /api and JSON POST /api. Actions are report, assign, close and reset. Every write requires the latest version. Conflicting updates return HTTP 409 and the latest state. Review before retrying. Bad inputs return 400. SQLite stores one JSON snapshot in exercise.db in the working directory. A write lock serializes transactions. This deliberately small design trades throughput for simplicity. A changed exercise can cause unrelated edits to need a retry. No offline queue. History begins at the first user action.
