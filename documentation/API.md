# HTTP and event contracts

Open documentation/openapi.json or the local Swagger UI for the published operations. The API is stateless at the servlet layer. Application sessions live in SQL. POST requests need X-ResQNet set to 1 and JSON unless uploading multipart data. Use the same loopback host as the browser.

## Identity

POST /api/auth/login accepts email, password and optional otp. Keep the two HTTP-only cookies. The access token lasts 15 minutes and refresh lasts eight hours from issuance. POST /api/auth/refresh with {} rotates the pair. POST /api/auth/logout revokes them. Register with name, role, email and password at /api/auth/register. Confirm the one-time code via /api/auth/confirm. The reset form also accepts a new password after /api/auth/forgot. POST /api/totp with password and then password plus code to enable an authenticator.

## Reports and operations

GET /api/state returns the signed-in snapshot including the server grants. The UI filters, sorts and pages the lists. The snapshot deliberately prioritizes a single classroom exercise over large deployments. GET /api/cases/{id} returns team ranking, candidates, decisions, evidence metadata, advice and history. GET /api/near?lat=16.4&lng=80.5&km=20 returns location IDs and distances. GET /api/forecast returns six series. GET /api/feeds exposes the configured source status. POST /api/classify accepts text or a saved incident id. POST /api/cases/{id}/file accepts a multipart file field. GET /api/files/{id} requires evidence access.

POST /api/command accepts an action and unique key. Keep the same key across retries. A successful response returns id, with zero for actions that have no incident identifier. A report payload follows.

```json
{"action":"report","key":"training-000042","district":"Guntur","lat":16.31,"lng":80.45,"category":"Flood","severity":"High","service":"Rescue","assistance":"Boat","people":3,"description":"Training group near bridge"}
```

| Commands | Additional fields |
| --- | --- |
| transition, assign, reassign, cancel, escalate, review, relate | id and version. Use status for transitions, team and approved for assignment, category and severity for review, target and decision for relationships. |
| team, member, availability | name, location, service and capacity for a new team. Existing team and member IDs for membership. |
| enroll, duty, verifyVolunteer, offer, task | Volunteer skill and consent, availability flag, volunteer record ID, incident and volunteer IDs, or task ID with status. |
| batch, resource, supplier, warehouse, move, release, consume | For move use type, batch and qty. Reserve needs incident, Transfer needs destination, Fulfill needs request. Release and consume use reservation id. |
| shelter, supplies, checkin, checkout, request | Check-in uses shelter, family and qty. Checkout uses occupancy id. Requests specify resource, qty and shelter or incident. |
| organization, approveOrg, campaign, donate, distribute | Campaign uses org, name, resource and goal. Donations use campaign and qty. Distribution uses id and destination. |
| message, read, announce, scenario | Channel and body, notice id, priority and body, or simulator settings. |
| profile, account, permission | Own preferences, verified account role and activation, or capability and grant flag. |

Reports need a supported district, assistance and 5 to 2,000 description characters. A queued report submits expectedOwner, which must match the current account. A repeated key must match the original request. State includes task_events. Team channels require membership or dispatch and messaging access. Incident channels require a valid incident. Volunteer coordinates require consent and an authorized viewer. Images are decoded and PDFs undergo structural checks.

Session absence returns 401, forbidden operations 403, malformed values 400, conflicts 409, throttled login requests 429 and unavailable inference 503. An authenticated WebSocket at /events signals committed changes. It contains only a refresh instruction. Refetch the authorized snapshot. Socket loss triggers periodic reads.

All POST requests under `/api/auth/` share a limit of 40 per source address per clock minute. Behind the web proxy, different browser sessions can share that address. A 429 response includes `Retry-After` in whole seconds until the next minute. Wait that long before trying again. Check credentials or permissions separately for 401 and 403 responses.

The AI service exposes GET /health, POST /classify with text, and POST /forecast with one to ten named series of 28 to 180 finite, nonnegative daily numbers up to 10¹². Classification accepts 1 to 2,000 characters after trimming. It receives no login credentials.
