# Deployment and administration

## Reproduce the local stack

Use docker compose config --quiet and docker compose up -d --build --wait in the repository root. Check docker compose ps and docker compose logs --tail 100. The proxy serves the PWA and forwards /api and /events. Nginx preserves the WebSocket upgrade. Separate AI, API, Grafana and Prometheus ports bind only to loopback. The database has no host port. Replace defaults in a private .env for an isolated exercise. The classroom accounts remain public fixtures.

Use the Users view to activate a verified registration. The desktop mailbox is .local/outbox. With Compose use docker compose exec api ls .local/outbox and read only the intended fictional account file. Codes expire after 20 minutes. High and critical notices create a local email delivery record. SMS_OUTBOX=true adds a simulated SMS record. External delivery is deliberately absent.

## Database and recovery

Run ./database/backup.ps1 -OutputFile exercise.dump while the database is running. Keep the dump outside submitted content. Restore into a new empty database. Use docker compose exec db createdb -U exercise restored, docker compose cp exercise.dump db:/tmp/restore.dump, then docker compose exec db pg_restore -U exercise --exit-on-error --no-owner -d restored /tmp/restore.dump. Compare table counts and verify Flyway history before changing the application URL. Retain the original. A recovery rehearsal on a valued database requires a separate environment.

On an empty database the loader seeds fictional records. Existing installations retain user records. In demo mode the upgrade repairs missing transitions and oversized groups on untouched historical seed assignments. Flyway V4 captures the latest known step of each pre-existing task. Earlier task steps cannot be recovered. DEMO=false skips accounts and examples on initialization. An administrator would need explicit provisioning before private use. This project is restricted to simulation.

## Cloud design for review

Use a public HTTPS application load balancer with an ACM certificate and WebSocket support. Route only the application to private ECS tasks or EC2 instances in private subnets. Keep the internal API and model reachable only from the necessary security groups. Terminate TLS at the managed edge, configure WEB_ORIGIN, Nginx connect-src and secure cookies together, and remove demo credentials. The current embedded web event broadcaster supports one API instance. Add a cross-instance broker before scaling horizontally.

Place RDS PostgreSQL in private database subnets. Have a database administrator enable PostGIS, use a separate migration owner and restrict the application account. Store secrets in Secrets Manager and deliver them by task role. Use encrypted backups. The Terraform file sketches only the database and assumes existing subnet and security group IDs. No infrastructure was provisioned. Review costs and policies separately.

Current attachments reside in SQL. A future S3 adapter should use a private encrypted bucket, malware scanning, policy-controlled download and expiry. Forward structured stdout to CloudWatch with retention and redaction. Compose aggregates bounded local logs via docker compose logs. Keep metrics and Grafana private. Alert on failed health probes, error rates, pool saturation and sustained latency. Never connect the exercise to an emergency service.

## Data sources

FEEDS defaults to false. The source panel displays marked local fallbacks. Opt-in uses fixed regional Open-Meteo current weather, a global NASA EONET event sample and Microsoft Planetary Computer Sentinel-2 metadata. The service caches results for 15 minutes and retries once with short timeouts. No user coordinates or report text go to those feeds. No external feed is certified for operational use. See the technical references in the final report.
