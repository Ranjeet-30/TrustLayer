# Local release checks

Run py tests/test_release.py to test allowed content, response headers, private paths, host checks and simulated hash mismatch. Run py scripts/integrity.py to check the inventory. No extra packages are required.

- Only names in scripts/public-files.json are served from apps/web. Do not put secrets there. The local web server is intended for one trusted laptop. Stop it before modifying files.
- The inventory was created from the existing V12 application. It is a local change detector, not an independent signature or a malware scan. A person who controls the computer can alter both the inventory and code. Files changed after startup are not continuously checked. Keep a trusted backup.
- After intentional edits, inspect git diff and git status, including all files under apps/web, then run py scripts/update_inventory.py only if every file is public and expected. Never regenerate to dismiss an unexplained mismatch.
- File sizes and standard header checks reject common mismatches. They cannot guarantee safe decoding. Unusual valid exports can be rejected. Use known test media and an updated browser. URL import requires HTTPS and internet access. The policy permits outbound HTTPS for that feature.
- Browser code, weights and scores are visible and can be modified by the user. There is no authentication, private server inference or authoritative audit trail. These are future engineering tasks. Never present a model score as guaranteed proof.
