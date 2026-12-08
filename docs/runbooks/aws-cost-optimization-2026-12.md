# Runbook: AWS cost optimization (December 2026)

**Goal:** stop paying for the NAT Gateway and ECS Container Insights, and tidy leftovers.
**Expected saving:** about **$44/month** (≈ $33 NAT Gateway net of one new task IP, ≈ $11 Container Insights).
**Downtime:** none expected. ECS starts the new task before it stops the old one.
**Code changes:** none. `infra/lib/*.ts` on `main` already describes the target state; it was just never deployed.

Account `479474520808`, region `us-east-1`. Commands assume a **non-root profile with deploy rights** called `rsl-admin`. Never use root.

---

## What changes (verified with `cdk diff`, 5 Dec 2026)

**Step 1: stack `rsl-prod-ecs`**
- ECS cluster `rsl-cluster-prod`: `containerInsights` goes from `enabled` to `disabled`.
- Service `rsl-backend-prod`: moves from the private subnets (`subnet-0321ad41019f3b3cf`, `subnet-0f99f39a7169ea29f`) to the public subnets (`subnet-0d03b6ab1ad8b23f4`, `subnet-012a856d85d9dff11`), with `assignPublicIp` going from `DISABLED` to `ENABLED`.
- Task definition: new revision at **0.25 vCPU / 512 MB**, which is the size already running (rev 9). CloudFormation's stale record says 1 vCPU / 2 GB. Environment variables, secret references, image and port are identical to live.
- Log group `…TaskDefwebLogGroupB0C453BF-hZboUkilq4uB`: retention goes from "never expire" to **14 days**. ⚠️ Backend logs older than 14 days get deleted. If you want to keep more, change `RetentionDays.TWO_WEEKS` in `infra/lib/ecs-stack.ts` first (for example to `THREE_MONTHS`; storage costs pennies).

**Step 2: stack `rsl-prod-vpc`**
- Deletes NAT Gateway `nat-088bcb5f2fbfbabdc` and Elastic IP `35.171.117.61`.
- Deletes the two default routes on the private subnets.
- Removes two now-unused exports.
- Subnets, the database, Redis and security groups are **not** touched.

## Why it's safe

- DB (`rsl-rds-sg-prod`) and Redis (`rsl-redis-sg-prod`) allow the task's **security group** (`sg-058c81e87a9b00cfe`), not an IP range, so moving subnets doesn't affect access.
- The task security group accepts inbound traffic **only from the load balancer on 8080**, so the public IP doesn't expose the container.
- Outbound is open, and the public subnets route to the existing Internet Gateway `igw-0e9d7a5a97a308cb2`.
- Rolling deploy: max 200% / min healthy 50% (rounds up to 1 task), 60 s health-check grace period.
- No code or docs reference the NAT's fixed IP.

---

## Pre-checks (5 minutes)

- [ ] **Confirm no third-party service has `35.171.117.61` on an IP allowlist.** Check the eBay, MySlabs, Sold-Comps, Sportradar, Ximilar, Resend, OneSignal and Google dashboards. After step 1, outbound calls come from the task's own IP, **which changes every time the task restarts**. If any provider needs a fixed IP, **stop here**: keeping the NAT is the price of a fixed IP.
- [ ] Use a write-capable, **non-root** profile: `aws sts get-caller-identity --profile rsl-admin` must not end in `:root`.
- [ ] Pick a quiet time. Traffic is low (~400 API requests/day), but US night time is safest.
- [ ] Note the current state: `aws ecs describe-services --cluster rsl-cluster-prod --services rsl-backend-prod --query 'services[0].taskDefinition' --profile rsl-admin` should print task def `:9`.

## Step 1: move the backend off the NAT, turn off Container Insights

```bash
cd infra
npm ci
npx aws-cdk@latest diff rsl-prod-ecs --exclusively --profile rsl-admin   # must match "What changes", step 1
npx aws-cdk@latest deploy rsl-prod-ecs --exclusively --profile rsl-admin
```

Takes about 5–10 minutes. Always use `--exclusively`, so no other stack is deployed.

**Verify:**
- [ ] `curl -s -o /dev/null -w '%{http_code}\n' https://api.rslcards.com/health` returns `200`.
- [ ] `aws ecs describe-services --cluster rsl-cluster-prod --services rsl-backend-prod --query 'services[0].{running:runningCount,td:taskDefinition,net:networkConfiguration}' --profile rsl-admin` shows 1 running task, a new revision, `assignPublicIp: ENABLED` and the public subnets.
- [ ] `aws ecs describe-clusters --clusters rsl-cluster-prod --include SETTINGS --profile rsl-admin` shows `containerInsights: disabled`.
- [ ] In the app: sign in with Google **and** Apple, scan a card (Ximilar/Gemini), load eBay comps, upload a photo (S3), send a support message (Resend email), receive a push notification (OneSignal).
- [ ] Over the next hour, NAT traffic drops to about zero (CloudWatch → NATGateway → `BytesOutToDestination`).
- [ ] **Wait 24 hours** so the daily and weekly background jobs run, then check backend logs for connection errors.

**Rollback (step 1):** move the service back while the NAT still exists:
```bash
aws ecs update-service --cluster rsl-cluster-prod --service rsl-backend-prod --profile rsl-admin \
  --network-configuration "awsvpcConfiguration={subnets=[subnet-0321ad41019f3b3cf,subnet-0f99f39a7169ea29f],securityGroups=[sg-058c81e87a9b00cfe],assignPublicIp=DISABLED}"
```
This is an emergency fix and causes drift. Fix the code afterwards. If the CloudFormation deploy itself fails, CloudFormation rolls back automatically.

## Step 2: delete the NAT Gateway (only after step 1 has been healthy for 24 h)

```bash
cd infra
npx aws-cdk@latest diff rsl-prod-vpc --exclusively --profile rsl-admin   # must show ONLY: EIP, NatGateway, 2 Routes, 2 Outputs removed
npx aws-cdk@latest deploy rsl-prod-vpc --exclusively --profile rsl-admin
```
If the diff shows **any subnet "replace"**, stop. That means the AZ context (`cdk.context.json`) wasn't loaded.

**Verify:** `aws ec2 describe-nat-gateways --nat-gateway-ids nat-088bcb5f2fbfbabdc --profile rsl-admin` shows `deleted`. Then repeat the app checks from step 1.

**Rollback (step 2):** in `infra/lib/vpc-stack.ts` set `natGateways: 1`, deploy `rsl-prod-vpc --exclusively` (about 5 min; the NAT comes back with a **new** IP), then use the step 1 rollback if needed.

## Step 3: cleanup (optional, minimal savings, each item permanent)

```bash
# Failed, empty App Runner stack from 17 Aug (owns no resources)
aws cloudformation delete-stack --stack-name rsl-prod-apprunner --profile rsl-admin

# Empty/near-empty log groups left from App Runner and early ECS deploys (1–2 KB each, or 0–463 bytes)
for g in \
  /aws/apprunner/rsl-backend-prod/52915e9cd9e2422ba1d4b347d3e711cf/service \
  /aws/apprunner/rsl-backend-prod/93304ebd636141e8a01e2eac9893d572/service \
  /aws/apprunner/rsl-backend-prod/9a7c0fe73c484718a1359a384f98a147/service \
  /aws/apprunner/rsl-backend-prod/ad25a2057ab5419196e2e6b3f1f5feb1/service \
  /aws/apprunner/rsl-backend-prod/e8dc5685567b4f2fbf965285e7ae7308/service \
  rsl-prod-ecs-RslFargateServiceTaskDefwebLogGroupB0C453BF-AZ0Y4zhQCX6v \
  rsl-prod-ecs-RslFargateServiceTaskDefwebLogGroupB0C453BF-ClpbtmWqb7tS \
  rsl-prod-ecs-RslFargateServiceTaskDefwebLogGroupB0C453BF-KeiSAnCFjWUY ; do
  aws logs delete-log-group --log-group-name "$g" --profile rsl-admin; done

# Amplify build logs never expire; keep 30 days
aws logs put-retention-policy --log-group-name /aws/amplify/d1z7h39dx6x6vj --retention-in-days 30 --profile rsl-admin
aws logs put-retention-policy --log-group-name /aws/amplify/d8z6k9hlgcpxf  --retention-in-days 30 --profile rsl-admin
```
After step 1, the `/aws/ecs/containerinsights/rsl-cluster-prod/performance` group stops receiving data and expires on its own (1-day retention).

## Not included (decided against for now)

- **Redis to Valkey** (~$2.30/mo): in this setup CloudFormation would *replace* the cache, losing queued jobs and changing its endpoint.
- **Graviton/ARM Fargate** (~$1.80/mo): needs multi-arch image builds in the GitHub Actions pipeline.
- **Replacing the load balancer** (~$15–25/mo): a re-architecture; revisit later.

## After it's done

- [ ] Check Cost Explorer after about 3 days: the NAT Gateway and CloudWatch metrics lines should be gone.
- [ ] Remove the temporary write access (or keep `rsl-admin` only if it's your normal deploy identity).
