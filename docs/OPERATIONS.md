# Phase 8 • Private pilot operations

IndexStudy stays prepared and closed. These commands never open enrollment. No live study, training or export is part of the rehearsal.

## Daily checks on the host

Run from the project root as the pilot owner. Docker Desktop, Lima, Python 3, curl and age are required. Run `brew install age` on a new Mac. The user LaunchAgent was installed on 28 December 2026 IST. It runs `infra/ops tick` at login and once a minute while awake and signed in. Use `infra/schedule remove` to uninstall and `infra/schedule install` to install once. Stopping the app does not start it again. The monitor will report the outage.

- Run `infra/ops check` before any session. Exit 1 means investigate. Read private/operations/health.json locally. A report older than two minutes may indicate sleep or a stalled agent. No remote notifications are configured.
- A protected HTTPS request must return 401. The rolling p95 of up to 20 such probes must remain under 500 ms. This checks routing, TLS and anonymous rejection. Authenticated classroom latency remains unmeasured.
- Check both worker heartbeats, the authenticated judge profile and the oldest queued attempt. Investigate a wait above 60 seconds sustained for five minutes. Inspect the latest 100 completed submissions for over 2% infrastructure failures. Smaller samples report a preliminary alert too. Wrong answers do not count as infrastructure failures. Template feedback stays enabled.
- For incidents record the UTC interval, deployed image ID, request IDs and responsible maintainer privately. Exclude source, credentials and contact details. Keep intake closed. Use `infra/pilot lock` for grading trouble. Reconcile pending receipts before retrying. Never replay an uncertain POST. Check worker health, run `infra/pilot verify` on an idle judge, confirm a clean fixture, document the cause and add a regression test. Require a separate decision before enabling grading or enrollment.

## Backup and recovery

`infra/pilot backup` makes a fresh snapshot. The agent targets 23 hours between encrypted snapshots and 29 days between drills. A missed target can occur while offline. Check for backups older than 24 hours and drill age over 30 days. The four-hour recovery goal includes rebuilding services and reconciling deletions, which the database drill alone cannot measure.

New snapshots in private/operations are encrypted with age and checked by decrypting in memory before atomic publication. If metadata changes during the dump the operation fails and the next due tick retries. Keep private/recovery/identity.txt owner-only. The key and snapshots currently share one Mac. Before taking real data arrange separate protected offline key custody, encrypted off-device storage, a retention period and deletion tracking. There is no automatic pruning. Six earlier local raw dumps were left untouched in private/pilot/backups. Never publish either directory.

Run `infra/ops drill` to verify the latest snapshot. It uses the running database image, no network, no workers, a temporary memory-backed data directory and a disposable PostgreSQL container. It compares migration revision, row counts, audit event counts and grouped task versions and verdicts. It revokes access and clears optional sharing, sessions and review packets in that copy, then destroys it. It never writes the live DB.

For actual recovery, isolate the replacement first. Restore only a verified snapshot, rotate credentials, reapply roles using the matching migration, invalidate all sessions and invites, and reconcile every withdrawal and deletion since the snapshot against an independent record. If there is no record, keep access, research and export disabled. Check queued jobs before starting workers. Test the matching build and rollback path privately before routing traffic. Never promote the drill container.

## Release evidence • 28 December 2026 IST

The GitHub workflow runs without deployment secrets and uses disposable databases. Locally run the same checks plus `python3 tests/release_guard.py` against the built site. Run the separate authenticated judge checks only on the pilot host. The runner client now retries transient GET failures twice. Batch POST delivery remains single attempt.

| Fixed fixture wave | Completed | p95 simulated FIFO wait | p95 total | Wall time |
| --- | ---: | ---: | ---: | ---: |
| Lab start, 3 cases | 30/30 | 20.78 s | 21.593 s | 22.403 s |
| Deadline, 9 cases | 30/30 | 49.605 s | 51.000 s | 52.398 s |

`infra/capacity` checks for an idle pre-enrollment pilot, then delivers fixed C++ fixtures serially to the real isolated judge. Each wave assumes all 30 arrived together. It bypasses the classroom API and database. It does not measure simultaneous browser clients, actual queue leases or worst-case programs. The first attempts did not finish. One reported a connection error. The full rerun passed after the reader change, which does not establish the original root cause. Keep the earlier 1/9 infrastructure alert visible. Five accepted submissions followed that failure in pilot history. Do not pad the sample.

Local metered runner fees were zero per completed job. The current setup uses existing hardware with no paid app, database or model service. Electricity, maintenance and off-device recovery costs are unmeasured. Set quotas and billing alerts before using any paid provider.
