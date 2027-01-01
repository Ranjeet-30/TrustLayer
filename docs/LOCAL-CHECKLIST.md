# TrustLayer local development review

Scope: the supplied TruthScan backup with the earlier frontend privacy checks. This review does not authorize public deployment. Results describe the local code, not a production service.

## Speed

1. Redis caching — Deferred. No measured need for shared caching. Keep personal scan responses out of shared caches.
2. Debounce search — Added a 180 ms delay for history text search. Dropdowns remain immediate.
3. Lazy-load images — Added native lazy loading to example thumbnails. Keep the first visible banner eager.
4. WebP — Already used for many examples. Retain original evidence files so re-encoding does not change scans.
5. Pagination — Browser history keeps ten summaries with a 30-day filter. The optional research endpoint returns up to 50 records. Cursor pagination remains deferred.
6. N+1 queries — No per-row query in the inspected history list. Profile against a live test database before claiming a performance result.
7. Brotli — Deferred to the future host. Verify Content-Encoding on text assets then.

## Interface

8. Loading states — Added score placeholders and progress feedback, with reduced-motion support.
9. Optimistic UI — Wait for scan results. Browser history changes immediately on deletion and warns if storage is unavailable.
10. Layout shifts — Partial. CSS uses aspect ratios. Measure layout shifts on mobile before release.
11. Responsive layouts — Added mobile history cards, larger touch targets and a compact filter layout. Physical phone testing remains open.
12. Empty states — Separate messages for zero scans and no matching filters. First visits start empty. The same browser profile can restore the latest ten summaries.
13. Page transitions — Existing CSS transitions and reduced-motion rules. No new routing animations.

## Security

14. Argon2id — Future authentication work only if managing passwords directly.
15. Server keys — TruthScan uses a backend environment variable. Keep real .env files private. Original media goes to the provider only when online review is enabled and consent is provided.
16. RBAC — Future account and role design. Browser history tokens do not authenticate users.
17. SQL injection — Reviewed parameter binding in the history queries. No live database testing performed.
18. Rate limiting — 180 API requests per IP per rolling minute per process. Six TruthScan upload starts per minute and two concurrent operations per process. These limits are not shared across workers.
19. Secure cookies — Added Secure for HTTPS requests. Retained HttpOnly and SameSite=Strict. Plain HTTP is for loopback development only.

## Scale

20. Horizontal scaling — Deferred. Do not run multiple workers while tickets are stored in process.
21. Job queue — Deferred. Current review state is temporary and lost on restart.
22. Stateless servers — Not currently stateless. Move ticket and job state to shared storage before scaling out.
23. Load balancing — Deferred until shared state and multiple instances exist.
24. Circuit breaker — Provider calls pause for 60 seconds after three consecutive network or server failures. No automatic replay of uploads.
25. Idempotency — Partial. Matching in-flight scans are suppressed and inference tickets are single-use. Durable retry keys are still pending.

## Reliability

26. Automated backups — Pending. The uploaded ZIP is a manual snapshot, not a tested PostgreSQL restore. Keep encrypted backups outside Git and test restores.
27. Structured logs — Added JSON API timing messages and disabled default access logs in Start-API.cmd to omit raw ticket URLs. Review any separate proxy and exception logging.
28. OpenTelemetry — Deferred. No external telemetry export.
29. API timeouts — Existing limits include 60 seconds for local prediction and 150 seconds per browser TruthScan request. These are not a total job deadline.
30. Tests — Includes inference and report tickets, browser summary storage, limits, privacy checks, cookies and timing. External provider calls are mocked. Live provider and PostgreSQL tests remain open.
31. Automatic rollback — Deferred to release engineering. Maintain a tested previous version and migration plan first.
32. p95 monitoring — Partial. Logs show a rolling nearest-rank p95 of response-header time for the latest 100 calls per endpoint per process. Resets on restart. No production alerts or dashboard.

## Local checks

Use the project virtual environment with test credentials disabled. The API checks require the local models. From the project root, run the following in PowerShell.

```powershell
python scripts/check_frontend.py
python scripts/integrity.py
foreach ($suite in 'api','private','truthscan','frontend_privacy','local_metrics','local_protections') {
    python -m unittest discover -s tests -p "test_$suite.py"
    if ($LASTEXITCODE -ne 0) { break }
}
node --test tests/test_history_store.cjs tests/test_upload_limits.cjs
```

Review the history screen on desktop and mobile. Verify a fresh browser profile, a returning visitor, the 30-day filter, a single deletion and clearing all summaries. The automated storage tests simulate profiles and do not exercise a real browser.
