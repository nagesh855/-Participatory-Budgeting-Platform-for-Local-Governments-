# Identity verification

Identity routes are mounted under `/api/v1/identity`. They use the normal JWT authentication middleware, Joi request validation, and a dedicated rate limiter. WebAuthn is implemented with `@simplewebauthn/server`; Aadhaar, face matching, and SMS delivery are provider adapters loaded by `IDENTITY_PROVIDER_MODULE` at server startup.

## Provider configuration

Set `IDENTITY_AADHAAR_PROVIDER=external` and/or `IDENTITY_FACE_PROVIDER=external` in production and provide `IDENTITY_PROVIDER_MODULE`. The module may export `aadhaarProvider`, `faceProvider`, and `otpProvider` objects. The expected methods are:

- Aadhaar: `initiate({ userId, cycleId, identifier }) -> { providerRef }`, `verifyOtp({ providerRef, otp }) -> { verified }`, optional `resendOtp({ providerRef }) -> { providerRef }`. An optional UIDAI face flow belongs only in the authorised provider adapter; this API has no webcam-to-Aadhaar matching path.
- Face: `enroll(frameBuffer) -> templateBuffer`, `verify(frameBuffer, templateBuffer) -> { matched, score }`. The adapter must perform real extraction/matching, return a normalized score from 0 to 1, and must not retain frames. The application encrypts the returned template using AES-256-GCM.
- OTP: `send({ mobile, code }) -> { providerRef }`, `verify(providerRef, code) -> boolean`.

The built-in mock Aadhaar OTP is `123456` and the development SMS mock sends a generated six-digit code to no external service. Mock adapters are disabled in production. The bundled mock face adapter is only a deterministic test stub, **not face recognition**, and is also disabled in production. A production deployment must configure genuine provider adapters and store `IDENTITY_TOKEN_SECRET` and a random 32-byte `IDENTITY_ENCRYPTION_KEY` in a secret manager. WebAuthn production settings must use the HTTPS origin and production RP ID.

## Routes

- `GET /identity/methods/:cycleId`
- `POST /identity/webauthn/register-options`, `/webauthn/register-verify`, `/webauthn/auth-options`, `/webauthn/auth-verify`
- `POST /identity/face/enroll`, `/face/verify`
- `POST /identity/aadhaar/initiate`, `/aadhaar/verify-otp`, `/aadhaar/resend-otp`
- `POST /identity/otp/send`, `/otp/verify` (`/otp/initiate` remains as a compatibility alias)
- `DELETE /identity/me`

Identity tokens are signed for five minutes, scoped to the authenticated user and cycle, and backed by a hashed JTI record. Vote submission consumes the JTI atomically. The raw token, method, Aadhaar number, OTP, face frame, and WebAuthn payload are not written to audit entries. Aadhaar state retains only a provider reference and last four digits; uploaded frame buffers are zeroed after adapter use. Face templates are encrypted at rest. The administrator setting `identityTemplateRetentionDays` controls their scheduled deletion (default 730 days). `DELETE /identity/me` removes credentials, templates, pending challenges, Aadhaar sessions, and unused identity tokens.

## Ballot unlinkability and database migration

For cycles with `votingConfig.requireIdentityVerification=true`, a `VoteParticipation` record stores only cycle, voter, and cast time. The corresponding `Ballot` stores the cycle, ballot contents, voting method (weighted or ranked choice), receipt and cast time, with no voter, identity token, or identity method. Therefore ballot updates and withdrawals are disabled for these cycles: enabling them would require linking identity back to a ballot. Legacy cycles retain the existing voter-linked behavior.

Before deploying this schema change to an existing database, drop the old non-sparse unique `cycle_1_voter_1` index from `ballots`; Mongoose will then create the new sparse unique index, which permits anonymous ballots. Back up the database and inspect the target index name before applying the migration. Do not drop the unique receipt or idempotency indexes.

```javascript
db.ballots.getIndexes()
// If the legacy index is present:
db.ballots.dropIndex('cycle_1_voter_1')
```

Enable identity verification only after at least one allowed method is configured and production adapters are reachable. Keep audit log retention aligned with the local retention policy; audit entries intentionally contain method/outcome metadata only.
