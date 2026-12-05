# AWS Backend Deployment Runbook (Hardened Phase 2 — No Custom Domain Required)

This guide deploys the hardened AWS backend for **Career Switch Assistant** (`apps/api` in private ECS Fargate subnets behind CloudFront HTTPS + ALB + WAF, private RDS PostgreSQL 16 with `rds.force_ssl=1`, private S3 buckets with TLS enforcement & access logging, and separated Secrets Manager secrets) using [infra/aws](../../infra/aws).

> **Important:** Never commit `backend.hcl`, `*.tfvars`, `*.tfstate`, or secret values to git.

---

## 1. Prerequisites

- AWS CLI v2 (`aws sts get-caller-identity` verified)
- Terraform `>= 1.6.0`
- Docker
- **Terraform State Bucket & Lock Table** (one-time bootstrap in your AWS account; no custom domain or ACM certificate needed when `use_cloudfront_https = true`)

---

## 2. Initialize Encrypted Remote State & Apply Base Infrastructure

1. Copy the backend and environment variable templates:
   ```sh
   cp infra/aws/backend.hcl.example infra/aws/backend.hcl
   cp infra/aws/environments/prod.tfvars.example infra/aws/environments/prod.tfvars
   ```
2. Edit `infra/aws/backend.hcl` with your state bucket name and region.
3. Edit `infra/aws/environments/prod.tfvars`:
   - Set `web_origins` to your Vercel URL (e.g. `["https://your-app.vercel.app"]`).
   - Keep `use_cloudfront_https = true` and `acm_certificate_arn = ""` (no domain needed).
   - Keep `ecs_desired_count = 0` for the initial apply until Secrets Manager and ECR are populated.
   - Set `budget_alert_emails` to your maintainer email(s).
4. Initialize and apply:
   ```sh
   cd infra/aws
   terraform init -backend-config=backend.hcl
   terraform plan -var-file=environments/prod.tfvars
   terraform apply -var-file=environments/prod.tfvars
   ```
5. Record the Terraform outputs: `cloudfront_url`, `rds_endpoint`, `rds_master_secret_arn`, `ecr_repository_url`, `db_secret_arn`, `api_secret_arn`, `ecs_cluster_name`, `ecs_subnet_ids`, `ecs_security_group_id`.

---

## 3. Populate Separated Secrets in AWS Secrets Manager

1. Retrieve the AWS-generated RDS master password:
   ```sh
   aws secretsmanager get-secret-value \
     --secret-id "<rds_master_secret_arn>" \
     --query SecretString --output text
   ```
2. Generate strong secrets for `AUTH_SECRET` (must match Vercel) and `SETTINGS_ENCRYPTION_KEY` (64-character hex per [ADR 004](../adr/004-ai-tier-settings-and-quota-enforcement.md)).
3. Populate `db_secret_arn` (`DATABASE_URL` with `?schema=public&sslmode=require`) and `api_secret_arn` (`AUTH_SECRET`, `SETTINGS_ENCRYPTION_KEY`, `GEMINI_API_KEY`).

---

## 4. Build & Push API and Migrator Images to ECR

From the **repository root**:

```sh
ECR_URL="<ecr_repository_url>"
TAG="v0.1.0"
AWS_REGION="us-east-1"

aws ecr get-login-password --region "$AWS_REGION" | docker login --username AWS --password-stdin "${ECR_URL%/*}"

docker build -f apps/api/Dockerfile -t "${ECR_URL}:${TAG}" .
docker push "${ECR_URL}:${TAG}"

docker build -f apps/api/Dockerfile --target migrator -t "${ECR_URL}:migrator-${TAG}" .
docker push "${ECR_URL}:migrator-${TAG}"
```

---

## 5. Run Database Migrations Inside the Private VPC

```sh
aws ecs run-task \
  --cluster "<ecs_cluster_name>" \
  --launch-type FARGATE \
  --task-definition "career-switch-assistant-prod-migrator" \
  --network-configuration "awsvpcConfiguration={subnets=[<private_subnet_1>,<private_subnet_2>],securityGroups=[<ecs_security_group_id>],assignPublicIp=DISABLED}"
```

Confirm the task exits with code `0` in CloudWatch Logs (`/ecs/career-switch-assistant-prod-api`).

---

## 6. Start the API Service & Verify CloudFront HTTPS

1. Set `ecs_desired_count = 1` in `infra/aws/environments/prod.tfvars` and run:
   ```sh
   terraform apply -var-file=environments/prod.tfvars
   ```
2. Verify HTTPS health endpoints using `cloudfront_url` (`https://<id>.cloudfront.net`):
   ```sh
   curl -i https://<id>.cloudfront.net/health
   curl -i https://<id>.cloudfront.net/health/db
   ```
   Both should return HTTP `200`, with `/health/db` reporting `"database":"connected"`.

---

## 7. Connect Vercel (`apps/web`)

1. Import the GitHub repository in Vercel with **Root Directory** `apps/web` and **Include source files outside of the Root Directory** enabled.
2. Set Vercel Environment Variables:
   - `NEXT_PUBLIC_API_URL` = `https://<id>.cloudfront.net` (`cloudfront_url` output)
   - `AUTH_SECRET` = `<exact_same_auth_secret>`
   - `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`
   - `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET`
3. Register OAuth callback URLs in Google Cloud Console & GitHub using your Vercel URL (`https://<your-app>.vercel.app/api/auth/callback/google` and `.../github`).
4. Ensure `web_origins` in `infra/aws/environments/prod.tfvars` matches your exact Vercel URL (`https://<your-app>.vercel.app`), then run `terraform apply` if you updated it after Vercel assigned your URL.
