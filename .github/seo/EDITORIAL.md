# Original technical content backlog (not submitted or published)

This file is a planning checklist, not customer proof, published content, approval, or outreach history. No raw client data, private screenshots, credentials, contact details or confidential URLs belong in this public repository.

## 1. n8n: deduplicating CRM leads after repeated webhook delivery

**Status:** outline only; no tests or publication claimed. **Best audience:** n8n Creator Hub or developer editorial site; choose one unique outlet first and respect exclusivity.

- Reader problem: repeated deliveries create duplicate leads; failed API request may be retried.
- Explain a stable event ID and destination unique key, an atomic upsert/unique constraint (not a race-prone check-then-create), and retry versus permanent failure.
- Synthetic fixture: send event ID `evt-demo-001` twice with imaginary company contact `lead@example.com` and same CRM identity. Then replay with changed non-key field. Use a fake endpoint or isolated disposable test database only.
- Expected outcome to verify before publication: one CRM lead after duplicates, update allowed non-key field, no live customer records, retry can be reproduced, no duplicate after a simultaneous delivery.
- Provide exact reproduction steps, workflow export stripped of secrets, expected and observed data, setup/cleanup, limitations and source documentation. Never imply a client result from a synthetic test.

## 2. GoHighLevel: test follow-up that stops on reply

**Status:** outline only; no tests or publication claimed. **Best audience:** a CRM/email automation blog.

- Reader problem: a lead replies, yet an already scheduled reminder goes out.
- Explain one test trigger, approved first email, wait and reply/exit logic. Work only in an isolated test location with controlled recipients.
- Synthetic scenario A: test lead@example.com replies during the wait; expected first message recorded, pending reminder canceled/skipped, no further send.
- Synthetic scenario B: a separate test contact does not reply; expected one approved reminder (respect unsubscribe/suppression settings). Include time, expected versus observed outcomes, and screenshot only from test data.
- Verify product behavior against current official documentation. Do not claim production delivery or conversion outcomes.

## Editorial pitch outline (draft only)

- One complimentary, tailored opening acknowledging the outlet's actual relevant article or templates.
- Offer the editor a specific reproducible technical tutorial with a safe template/fixture, useful failure case, and clear limitations. State that it is original or disclose prior publication.
- Ask whether it fits, their editorial terms and submission procedure, and whether they accept one genuinely relevant reference. Do not demand a followed link, offer reciprocal links for ranking, require a positive review, or represent a paid placement as free.
- No outreach or application is sent until a human approves specific recipient, contents, channel and any fees (budget $0 by default); never auto-send. Editorial approval is needed before publishing on our own site or another's. Avoid duplicate pitches and follow any AI disclosure rules.

## Release checklist

1. Verify eligibility and terms at official source; ensure cost remains zero.
2. Draft privately, validate on synthetic data, remove secrets, and include sources, reproducible steps and honest limitations.
3. Record evidence and obtain owner sign-off before contacting an editor or submitting. Avoid storing emails/approval correspondence in this public repo.
4. If accepted and publicly visible, add the real external placement URL and intended AutomateIQ canonical target to `backlinks.csv` after checking the actual link. Do not register prospects as placements.
5. Track actual qualified leads, not just mentions; no hidden AI instructions or link schemes. Respect nofollow/sponsored/ugc; a genuine referral can still help a reader.
