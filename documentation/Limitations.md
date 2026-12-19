# Release boundaries

This release is a classroom simulator. The earlier phase records were missing at intake. The legacy copy and recorded SHA-256 provide continuity with the only available code.

- Translations cover navigation, key form labels and new-report notices. Additional copy and option labels remain English. Human language and assistive-technology reviews remain outstanding.
- Role-aware dashboards share a command centre with different metrics, shortcuts and queues. Broader training data is visible to signed-in users. General and incident channels are shared by staff with messaging access. Team channels require membership or dispatch access. A deployment with real identities needs narrower access, stronger upload inspection, secure secret storage and independently reviewed controls.
- The offline queue covers new reports for a previously signed-in device. It does not queue attachment uploads or privileged edits. It stores pending content locally, so use fictitious data and a trusted browser.
- Geography is schematic. Exercise zones and hospital points are illustrative. Replay covers daily creation windows, individual history events and assignment intervals. Marker severity and team bases reflect present values. The simulator models capacity and priority. Both site plans pool material classes, treat demand as divisible and ignore travel.
- Forecast proxies and classification use synthetic data. No field or participant study was performed. The optional weather, event and imagery adapters are disabled and live mode was not validated. SMS and email are local simulations.
- The state endpoint returns a classroom snapshot with client-side pagination. Assignment attempts reset with the API process. WebSocket fan-out is local to one JVM. The system has no production SLO, high-availability broker or operational certification.
- GitHub Actions and the RDS Terraform example were prepared without remote execution or provisioning. No paid service is required. Container logs are aggregated locally. A PostgreSQL restore to a separate database and a short k6 run succeeded. Independent security review remains outstanding.
