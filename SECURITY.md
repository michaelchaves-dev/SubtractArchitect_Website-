# Security

This repository is the public Subtract Architect Studios website: static pages on Vercel plus one Node serverless form handler at `api/inquiry.mjs`.

## Secret hygiene

Mail, mailbox, and backup credentials live only in the Vercel environment. They are never committed, never logged, and never returned by `/api/inquiry`.

Required sending configuration is one of:

- `HOSTINGER_MAIL_TOKEN` and `HOSTINGER_MAILBOX_ID`
- `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASS`

`BLOB_READ_WRITE_TOKEN` is optional backup storage. If mail credentials or a valid recipient are missing, the handler fails closed and tells the visitor to email Michael directly.

Local `.env` files, private keys, and credential JSON belong outside git. `.gitignore` covers those paths. CI runs a fail-closed secret scan on every pull request and on pushes to `main`.

## Form boundary

`POST /api/inquiry` accepts only same-origin browser submissions of `application/x-www-form-urlencoded`. It rejects foreign origins, oversized bodies, unknown or oversized fields, and header-injection characters in email and other header-bound fields. CORS on this mutation route never uses `*`. A hidden honeypot field and a best-effort per-instance rate limit reduce automated abuse. The rate limit is not a shared global quota across Vercel isolates.

The health `GET` reports only whether mail and backup appear configured. It does not return secret values.

## Authority separation

- **T0** is the public website and unauthenticated visitors. T0 can read published pages and submit the request form. T0 cannot read environment secrets, send mail as the studio mailbox, or open the private backup store.
- **T1** is owner-held operational authority: Vercel environment variables, the Hostinger mailbox, and the private Blob store. Only the serverless handler, running with those T1 credentials, may send a request email or write a backup copy.

A successful form POST is a T0 request for T1 delivery. It is not a grant of T1 authority.

## What this repository does not claim

This Phase 1 work adds transport headers, form-boundary checks, CI, and an SBOM. It does **not** claim post-quantum cryptography, FIPS validation, or a certified security assessment. The public site describes a readiness scan as a report, never as a certification.

## Reporting

Email security concerns to Michael@SubtractArchitect.com.
