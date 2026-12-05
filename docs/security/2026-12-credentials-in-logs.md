# Runbook: credentials written to backend logs

**Found:** December 2026, while testing the dealer app locally.
**Fixed in code by:** the `fix/backend-secret-logging` pull request.

## What happened

Until this fix, the production backend wrote the following to its CloudWatch logs:

| What | Where it came from |
|---|---|
| Passwords (sign-in, sign-up, reset) | Request bodies in the `[TRACE …] ◄── END` line (`backend/src/index.ts`) |
| Access and refresh tokens | Response bodies in the same line (login and refresh responses) |
| Sign-up, sign-in and password-reset codes | `console.log` calls in `backend/src/modules/auth/auth.service.ts` |
| Full Expo push tokens | `backend/src/modules/notification/notification.repository.ts` |

Anyone who could read the backend log group could have signed in as any user
who logged in, signed up or reset a password while these lines were live.

The ECS task keeps logs for 14 days (`logRetention: TWO_WEEKS` in
`infra/lib/ecs-stack.ts`), so older entries have already expired.

## After the fix is deployed

These steps need AWS access, so whoever owns the account should run them.
Run them **after** the fixed backend is live, or new secrets keep arriving.

1. **Delete the exposed log data.** In CloudWatch Logs, find the backend log group
   (streams prefixed `rsl-backend`) and delete its log streams from before the
   deploy, or delete and recreate the log group. Check who has
   `logs:GetLogEvents` / `logs:FilterLogEvents` on it and remove anyone who
   doesn't need it.

2. **Sign everyone out.** Both are needed:
   - Delete all refresh tokens, so no saved session can be renewed:
     ```sql
     DELETE FROM refresh_tokens;
     ```
   - Rotate the JWT signing keys, so access tokens already issued stop working.
     Generate a new pair with `scripts/generate-keys.sh`, put it in SSM at
     `/rsl/prod/config/jwt_private_key` and `/rsl/prod/config/jwt_public_key`,
     then force a new ECS deployment:
     ```bash
     aws ecs update-service --cluster rsl-cluster-prod --service rsl-backend-prod --force-new-deployment --region us-east-1
     ```
   Everyone will have to sign in again once.

3. **Decide on passwords.** Passwords typed during the exposure window were
   logged. Options, from lightest to strongest:
   - Email password users suggesting they change their password.
   - Require a password reset on next sign-in for accounts that used password
     sign-in in the last 14 days.

4. **Check for misuse.** Look for sign-ins from unusual IPs or devices in the
   `refresh_tokens` table (`ip_address`, `device_info`) before deleting it in
   step 2. Export it first if you want to keep the evidence.

## What the code fix does

- Auth routes (`/v1/auth/*`) and push-token registration never log request or
  response bodies.
- Every other logged body goes through `redactSecrets`
  (`backend/src/lib/redact.ts`), which masks fields named like passwords,
  codes, tokens, secrets, API keys and auth headers.
- One-time codes are printed only when `NODE_ENV` is `development`, `dev` or
  `test`, and are generated with `crypto.randomInt` instead of `Math.random`.
- Push tokens are logged as their last six characters only.
