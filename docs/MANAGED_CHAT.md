# Managed public answers

The current client defaults to local help. When an origin is available, the managed adapter supports an individually approved public question. Automatic research has separate consent. Private context, previous turns, actions and raw audio are outside this route.

## Ordinary Android release

**Release target** A person installs the app, chooses whether eligible public questions can go online and talks. No developer account, provider token, model menu, pass renewal, PC or billing decision. The [Android audit](../HANDOFF.md#android-audit-214) found no configured origin. The following work remains open.

1. **Separate build types.** Keep local review builds usable with an empty origin. Add an explicit managed release check that fails before distribution on a missing or invalid approved HTTPS origin, absent integrity configuration or mismatched package and signing identity. Verify the packaged value, not just the build environment. Never treat a local build as evidence of hosted availability.
2. **Prepare the owner service.** Use the authorized deployment and operator settings below. Check enrollment, durable limits, server reachability, upstream free eligibility and disabled billing. Report missing prerequisites by name only. Keep secrets out of the client, repository, test fixtures and logs. Do not bypass Play checks, substitute a public proxy or enable paid resources. Continue independent work when deployment is unavailable.
3. **Offer a clear choice.** Explain the destination, data scope and revocation before use. Support automatic eligible public questions, review each time and phone-only. Preserve existing local, review and provider grants on upgrade. Never convert search permission to chat permission. Add the automatic option only with matching client and server scope. Keep private memory, communications, files and tool execution local unless separately authorized. Never send a prior turn under a single-question grant.
4. **Recover safely.** Keep the existing quota and access restrictions. Handle a lost rotation response through protected client state and bounded authenticated recovery. Verify cancellation and revocation before delivery. Do not retry a potentially executed action or repeat an answer. Preserve drafts and local tools through network loss. Preserve access to previous paired configurations.
5. **Verify the ordinary path.** On a licensed release with the PC off, use a new public Hinglish question. Verify enrollment, actual returned model, provider use at zero cost, relevance, first useful speech, caption timing and a follow-up in the permitted context. Check denial, expiry, failure and offline use separately. Retain only redacted status, timings, model and consent mode. A provider sample, HTTP success, web result or emulator fixture cannot close this check.

The following sections describe the current implementation and operator responsibilities.

## Release configuration for maintainers

- Leave the public build value `ARMAN_MANAGED_ORIGIN` empty for local editions. An owner release can specify an HTTPS origin without a path, query, credentials or port. The client rejects redirects. Do not reuse a stored refresh capability for another origin.
- The Play distribution must match the application ID and signing certificate. Link Play Integrity for the app. Enrollment uses a [classic integrity request](https://developer.android.com/google/play/integrity/classic) with a single-use, expiring nonce. The service checks the decoded nonce, timestamp, package, certificate, Play recognition, device integrity and license. Sideloaded review builds do not prove this works.
- The owner process is `backend.mobile_relay:app`. Use a dedicated private service identity for Play decoding. Configure `ARMAN_INTEGRITY_SERVICE_FILE` as a protected file path, `ARMAN_PLAY_SIGNING_SHA256` as the URL-safe base64 Play signing digest, and `ARMAN_FREE_ROUTER_KEY` through the operator's secret store. Never collect these values in the app. Confirm the account has billing disabled before setting `ARMAN_BILLING_DISABLED` to `confirmed`. No legacy relay pass is needed.
- Set `ARMAN_ACCESS_DATABASE` to a protected absolute SQLite file outside the checkout. Every worker must use the same durable local file. Separate per-replica files would split the limits. Keep the service behind HTTPS with trusted proxy settings, bounded request size and edge throttling. Disable body, header, debug and upstream response logging. Never include bearer material in URLs or diagnostics.
- Only `/managed/v1/` routes are needed. The older `/chat` service remains independent. Leave legacy credentials unset for managed-only operation. Do not expose the desktop agent or loopback listener.

## Service limits and failure behavior

Each access grant permits one public completion within 75 seconds. Renewal rotates both grants and invalidates the previous pair. The idle refresh lifetime is 14 days. Reconnect through privacy settings if a rotation result was lost. Revocation disables both grants. Local opt-out suppresses further requests even when the network cannot confirm server revocation.

The server checks free-account eligibility before enrollment, rotation and generation. Only the free router is allowed, with zero maximum prompt, completion and request prices, no fallback, no data collection and zero retention routing. A response must identify the selected model and contain a zero-cost usage record. The [account limits](https://openrouter.ai/docs/api/reference/limits) and [routing controls](https://openrouter.ai/docs/guides/routing/provider-selection) can change. Verify them before connecting a real service.

The local policy reserves at most 4,096 units per completion using UTF-8 input size, overhead and the maximum output. It refuses output exceeding the reservation. These are conservative quota units, not tokenizer measurements. The daily ceilings are 10 requests and 20,000 units per enrolled session family and 40 requests and 64,000 units across the database. One request per family and two globally may run at once. Failures do not refund reservations. New enrollments are capped separately. A new enrollment is a new family, not a durable hardware identifier.

## Acceptance evidence

Use isolated synthetic requests in `backend.test_managed_chat` and `mobile/personal/verification/managedOnline.test.mjs`. They do not verify Google, a live provider or an audible answer. A licensed Android install, the authorized owner service and observed zero-cost usage are still required. Record only the route, model, timings, receipt status and listener outcome. Test denial, expiry, cancellation, a changed origin and offline recovery independently. Never replay a failed turn or a tool action.
