# Habiting sync roadmap

Sync is planned. Daily Streak Counter currently sends no data to Habiting.

## 1. Connect and preview

- Start with Habiting’s [MCP interface](https://github.com/srihas115/habiting/blob/dev/docs/operations/mcp-setup.md) at `https://habiting.vercel.app/api/mcp`. Verify the deployed tool list and account before enabling sync. Use a direct API adapter if it offers narrower permissions or better support for historical dates.
- Allow the signed-in owner to connect, test and disconnect. Store credentials only on the server. Require a scoped, revocable credential before enabling unattended writes. Habiting’s documented mobile token grants broader access.
- Read `get_today_summary` and `get_progress_overview`. Map a streak to a stable habit ID, show both timezones and preview differences without writing. Start with checkbox habits.

## 2. Send new check-ins

- Save each local check-in and a pending sync job in the same transaction. Keep local check-ins available during outages.
- Read the target first. Skip completed days. Use `log_habit` with the explicit local date, expected version and a durable request UUID. Retry the same payload and UUID after timeouts. Pause on expired credentials, mismatched dates or conflicts.
- Show pending, synced and needs-review states. Test duplicate delivery, midnight rollover, DST and a remote edit while offline.

## 3. Import and reconcile

- Offer an owner-approved import preview for dated completions. Never infer missing history from streak totals. Keep deletions and undo manual.
- Add two-way sync once origin tracking prevents echoes and conflict resolution preserves both histories. Evaluate counters and `check_in_quit` separately.
- Disconnect must stop pending work, clear the credential and preserve both apps’ records.
