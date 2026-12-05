output "vpc_id" {
  description = "VPC ID containing ALB, ECS, and RDS."
  value       = aws_vpc.main.id
}

output "ecs_subnet_ids" {
  description = "Subnet IDs used by ECS API and migration Fargate tasks."
  value       = local.ecs_subnet_ids
}

output "ecs_security_group_id" {
  description = "Security group ID attached to ECS API and migration tasks."
  value       = aws_security_group.ecs_api.id
}

output "rds_endpoint" {
  description = "Private PostgreSQL endpoint (host:port)."
  value       = aws_db_instance.postgres.endpoint
}

output "rds_master_secret_arn" {
  description = "AWS-managed Secrets Manager ARN holding the RDS master credentials."
  value       = try(aws_db_instance.postgres.master_user_secret[0].secret_arn, null)
}

output "s3_bucket_name" {
  description = "Private S3 bucket name for resume uploads."
  value       = aws_s3_bucket.resumes.bucket
}

output "logs_bucket_name" {
  description = "Private S3 bucket name for ALB and S3 access logs."
  value       = aws_s3_bucket.logs.bucket
}

output "ecr_repository_url" {
  description = "ECR repository URL for API and migrator images."
  value       = aws_ecr_repository.api.repository_url
}

output "alb_dns_name" {
  description = "ALB DNS name (used directly when use_cloudfront_https = false, or as CloudFront origin)."
  value       = aws_lb.api.dns_name
}

output "cloudfront_url" {
  description = "Free HTTPS API base URL provided by CloudFront when use_cloudfront_https = true (use this for NEXT_PUBLIC_API_URL on Vercel)."
  value       = var.use_cloudfront_https ? "https://${aws_cloudfront_distribution.api[0].domain_name}" : null
}

output "db_secret_arn" {
  description = "Secrets Manager ARN where DATABASE_URL must be populated."
  value       = aws_secretsmanager_secret.db.arn
}

output "api_secret_arn" {
  description = "Secrets Manager ARN where AUTH_SECRET, SETTINGS_ENCRYPTION_KEY, and GEMINI_API_KEY must be populated."
  value       = aws_secretsmanager_secret.api.arn
}

output "ecs_cluster_name" {
  description = "ECS cluster name."
  value       = aws_ecs_cluster.main.name
}

output "ecs_service_name" {
  description = "ECS API service name."
  value       = aws_ecs_service.api.name
}

output "ecs_migrator_task_family" {
  description = "ECS migration task definition family."
  value       = aws_ecs_task_definition.migrator.family
}

output "github_deploy_role_arn" {
  description = "IAM role ARN for GitHub Actions OIDC deployments (when github_repository is set)."
  value       = var.github_repository != "" ? aws_iam_role.github_deploy[0].arn : null
}
