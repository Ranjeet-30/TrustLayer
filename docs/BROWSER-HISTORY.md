# Browser history and upload limits

The current FastAPI source keeps the latest ten scan summaries per browser profile and origin, including filenames, dates and results. New origins start empty. Reports saved in a different domain, port, old session or research database are not imported. A shared profile is shared history. Private browsing, storage restrictions, clearing site data or eviction can remove history. Full reports and original previews are not restored. Download the full report before leaving.

Last 30 days filters saved entries only. All saved scans resets the filters. Clear history removes all saved summaries in this profile, including filtered ones. It does not erase downloads, provider records, existing database rows or other browser profiles.

Research database archiving now requires TL_RESEARCH_ARCHIVE=1 and DATABASE_URL in backend configuration. Leave it off for ordinary visitor use. The older archive is not migrated or deleted. Original uploads to TruthScan require confirmation. The local API receives prepared scan data. Do not expose the loopback research API directly to the public.

One file per scan. Images allow 30,000,000 bytes and 32 million pixels. Videos allow 100,000,000 bytes. Videos allow ten minutes and sample at most 20 frames. PDFs allow 25,000,000 bytes and 50 pages. These are input checks, not hosting guarantees.

The separate browser-only hosting build needs these changes ported before publishing. In that architecture the original file can remain on-device and the visitor downloads model assets. Do not send large original files through ordinary serverless function bodies. A provider upload service would require its own authorized, size-limited flow and retention policy.

Local protections include a 180-request rolling minute per client IP and process, a 60-second pause after three consecutive upstream network/server failures, file signature checks, and an in-flight duplicate scan guard. These are starting settings for local testing, not distributed controls.
