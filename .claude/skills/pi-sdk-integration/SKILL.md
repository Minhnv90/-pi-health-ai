---
name: pi-sdk-integration
description: Use when reviewing or testing HEALTH SI Pi SDK sandbox login, backend verification, identity mapping, or authentication failures.
---
# Purpose
Verify Pi authentication without exposing credentials or trusting frontend identity claims.
# PROTECTED
Never expose Pi access tokens, API secrets or private user data. Never disable backend verification to make login pass.
# Triggers
Pi SDK initialization, login, token verification, UID mapping, session handling or Pi app URL changes.
# Required inputs
SDK integration source, backend verification route, sandbox configuration and synthetic token fixtures.
# Workflow
1. Confirm SDK mode and app origin from source/config; do not infer production readiness from sandbox.
2. Trace login result to backend verification and server-side identity derivation.
3. Test synthetic valid, invalid, expired, missing and malformed token cases.
4. Verify frontend does not persist access tokens in localStorage or expose backend secrets.
5. Check logout/session expiry, replay handling and origin restrictions where implemented.
6. Separate mocked SDK tests from live Pi Browser verification; live check remains PENDING without authorized session.
# Output
Login flow; token handling; negative-case matrix; test evidence; sandbox/live limitations.
# PASS criteria
Backend verifies token, identity is derived server-side, invalid/expired tokens fail closed and secrets stay server-side.
# FAIL criteria
Client-trusted UID, token leakage, verification bypass or invalid token accepted.
# Stop conditions
Real token encountered, live account action required, unknown app origin or request to bypass verification.
# Approval requirements
Owner approval for Pi app settings, secrets, origin/CORS, deployment and production integration.
# Version
1.0.0
# Changelog
- 1.0.0: Initial HEALTH SI-only Pi SDK protocol.
