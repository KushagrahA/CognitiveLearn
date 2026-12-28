# CognitiveLearn private classroom

The pilot runs on this Mac using a dedicated PostgreSQL volume, FastAPI and Caddy. Only the HTTPS entry point binds to the private network. Use a trusted LAN and keep Docker Desktop running and the Mac awake. Do not forward the port or tunnel the app. The older loopback demo and its invitations remain separate.

## Join ArraysLab

1. Get the HTTPS address and the public Pilot-CA.cer file directly from the organiser. Compare its SHA-256 fingerprint with the organiser over a separate trusted channel before installing it. Trusting a root certificate affects other sites too. Use a permitted test device and remove the pilot trust when finished. The issuing key was generated temporarily and removed. The service uses a 90-day leaf certificate. Never transfer a key, a backup, config.env, the whole private folder or another participant's code.
2. Install the verified certificate as a trusted CA for the browser. On iPhone or iPad use Apple's [certificate trust instructions](https://support.apple.com/en-us/102390). If device policy prevents this, use an approved device. Stop on any certificate warning. Do not bypass verification. On a network with client isolation, ask the network owner for an approved LAN.
3. Open the HTTPS address. Select **Activate account or reset password**. Enter ArraysLab, the exact alias, the single-use code and a unique password with at least 12 characters. Subsequent logins use the class, alias and password. Each alias belongs to one person. Each browser has its own revocable session. Sign out before handing over a shared device.
4. Students can write C++17 in the editor or Plain text. **Run** checks the public samples. **Submit** also grades private cases. Only eligible submissions count toward optional feedback. If the judge is offline, the two buttons lock while drafts stay available. Wait for Saved before switching devices. A stale draft gets a conflict instead of overwriting a newer edit. Under Progress and Class, optional choices remain independent. Staff see the dashboard or review queue assigned to their role. No scores, reviews or training labels can be generated from drafts. The dashboard requires five consenting learners with two graded tasks each.

## Organiser

Run commands in the CognitiveLearn repository root. The first installation used Docker Desktop, Node, Python 3 and OpenSSL with EC and -addext support. First installation only uses npm ci --prefix web followed by infra/pilot init and infra/pilot start. Do not reinitialise an existing database.

    infra/pilot status
    awk -F= '/^LAN_IP=/{print "https://" $2 ":8443/"}' private/pilot/config.env
    openssl x509 -in private/pilot/Pilot-CA.crt -noout -fingerprint -sha256 -dates
    openssl x509 -in private/pilot/tls/site.crt -noout -enddate

Student enrollment is closed across the pilot. The API blocks student activation even with existing invitations. Staff can use /staff/problems. Hand out only staff codes, one per person privately from private/pilot/codes. Invites expire after 24 hours. Reissuing the exact invite for an unused alias replaces its previous code. Independently verify identity before reset. Reset immediately invalidates the old password and all device sessions and gives 30 minutes to activate a new password. Revocation is permanent and removes active review data. Do not reuse identities or put codes in URLs or logs.

    infra/pilot invite ArraysLab ReviewerC --role reviewer

These are independent examples. Assign splits before observing submissions. Keep both reviewers and the adjudicator independent. Operator access requires local Docker privileges. No remote admin or mail service is exposed. Passwords use Argon2id. Five-minute signed access tokens stay in memory. Rotating refresh cookies expire after seven days for students and eight hours for staff. A reused refresh token revokes the affected session family. Login throttling is per API process.

## Operate and recover

    infra/pilot backup
    infra/pilot stop
    infra/pilot start

Back up before upgrades and after each session. The private PostgreSQL dumps contain personal data and credential hashes. Restrict access and maintain encrypted copies and a deletion schedule. Use [Phase 8 operations](OPERATIONS.md) for the encrypted backup, local schedule and isolated recovery drill. Stop preserves the volume. Never remove the volume during a routine upgrade. Keep the old version of the source and build before upgrading. Test recovery in an empty isolated database with pg_restore --exit-on-error --no-owner --no-acl. Reapply database privileges, invalidate sessions and reconcile withdrawn consent before any restored instance serves traffic. Roll back to the last tested compatible build with grading still locked.

If the Mac changes private IP or the leaf approaches expiration, run infra/pilot backup, then infra/pilot renew followed by infra/pilot start. This stops the services and issues a new trust anchor. Verify and distribute the new public certificate, retire the old trust and use the new address. Reserve the Mac's address on the router when possible.

## Verification and release boundary

    api/.venv/bin/python -m pytest -q api
    api/.venv/bin/python tests/study_flow.py
    node tests/studio_https.mjs
    python3 tests/release_guard.py

The study rehearsal uses a disposable database. The HTTPS test uses the real pilot, creates temporary staff in a separate class, checks both desktop and mobile layouts and revokes each account. Revoked membership and audit records remain. It does not create students or publish content.

Reserve tests/pilot.py and tests/pilot.mjs for a separate student-enabled environment. These checks create random test aliases and revoke them afterwards. With grading enabled these tests execute real C++ and retain test attempts in a separate class. Personal feedback is temporarily enabled for one test account, then withdrawn. They never opt in to research. The browser test pins the pilot certificate key. The API test verifies the CA and IP. Run tests/restart_worker.py only on an empty pilot before enrollment. It restarts the worker during a confirmed delivery and waits for its lease to expire.

## Isolated execution server

The private pilot uses a dedicated Debian 13 VM named cl-judge on the same Mac through Lima and Apple Virtualization. The VM has a separate Linux kernel and Docker daemon, two virtual CPUs, 2 GiB RAM and a 9 GiB virtual disk. No project folders are mounted in the guest. The existing localhost compiler is separate. Keep both the VM and Docker Desktop running. This is a small LAN pilot with one serial grading worker. There is no separate physical machine, public hosting or independent uptime.

The trusted worker sends only source, per-case stdin and fixed limits through mutual TLS to the guest's loopback service via port 19443. The service implements the three Judge0-compatible operations used here, languages, batch submission and receipt lookup. It is a project-specific adapter using the existing compiler and runtime. It does not run the upstream Judge0 distribution. Its private client certificate is mounted only in the grader. The API receives no runner credentials. The feedback worker uses the existing template fallback.

Each job compiles once in a fresh container with a 32 KiB source limit, 512 MiB RAM and an 18-second wall limit. Each test starts a new unprivileged, network-disabled runtime with a syscall allowlist, one process, 2 CPU seconds, 5 elapsed seconds, 256 MiB memory and 64 KiB combined output. Private case inputs stay out of browser results. The runner keeps results in memory for up to five minutes for retry by receipt. Lost receipts or VM restarts can produce an infrastructure error. Such failures do not count as learner errors. The worker resumes confirmed receipts after a 90-second lease. Admission closes on stale heartbeats, with up to 12 seconds for expiry and another browser polling interval for the buttons to update.

### First installation or certificate rotation

Use a trusted Mac with Homebrew Lima, OpenSSL, Docker Desktop and the pilot initialised. Run in a maintenance window after checking that no jobs are active. The installer transfers only the two sandbox images, runner code, public CA and guest identity. It replaces the runner identity on every installation. The private web certificate and judge certificates are independent.

    docker build --pull --target compiler -t cl-compiler:local api/runner
    docker build --target runtime -t cl-runtime:local api/runner
    infra/pilot backup
    infra/pilot lock
    infra/judge/install
    infra/pilot enable

Keep the VM patched. Reboot it after kernel upgrades and rerun verification. The service runs its own isolation probes on each start. Verify the certificate expiry and rotate before 90 days. Do not publish any file under private. The issuer private key is discarded after provisioning. No certificate changes on student devices are required to rotate the runner.

    openssl x509 -in private/judge/client.crt -noout -enddate
    limactl list
    limactl shell --workdir / cl-judge sudo systemctl is-active cl-judge
    infra/pilot status
    infra/pilot verify

Run verification with an idle queue because it uses the only grading slot. To disable grading and keep draft access run infra/pilot lock. To stop the whole lab run infra/pilot stop followed by limactl stop cl-judge. The normal start command starts the VM if remote grading is enabled. Keep the web service on the private network. Public deployment would require further capacity, security and operations review.

For the separate classifier study, see [the facilitator guide](STUDENT-STUDY.md).
