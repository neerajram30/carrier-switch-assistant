variable "project_name" {
  description = "Short slug used for AWS resource naming."
  type        = string
  default     = "career-switch-assistant"
}

variable "environment" {
  description = "Deployment environment name (e.g., staging, prod)."
  type        = string
  default     = "prod"
}

variable "aws_region" {
  description = "AWS region to deploy backend resources into."
  type        = string
  default     = "us-east-1"
}

variable "vpc_cidr" {
  description = "CIDR block for the application VPC."
  type        = string
  default     = "10.20.0.0/16"
}

variable "use_nat_gateway" {
  description = "Run ECS tasks in private subnets behind a NAT Gateway (recommended for production). Set false only in non-prod to omit NAT Gateway cost."
  type        = bool
  default     = true
}

variable "db_instance_class" {
  description = "RDS PostgreSQL instance class."
  type        = string
  default     = "db.t4g.micro"
}

variable "db_allocated_storage" {
  description = "Initial RDS storage size in GiB."
  type        = number
  default     = 20
}

variable "db_max_allocated_storage" {
  description = "Maximum RDS autoscaling storage size in GiB."
  type        = number
  default     = 100
}

variable "db_name" {
  description = "Initial PostgreSQL database name."
  type        = string
  default     = "career_switch_assistant"
}

variable "db_username" {
  description = "Master username for RDS PostgreSQL (password is managed and rotated by AWS Secrets Manager)."
  type        = string
  default     = "csa_admin"
}

variable "db_backup_retention_days" {
  description = "Number of days to retain automated RDS backups."
  type        = number
  default     = 7
}

variable "db_deletion_protection" {
  description = "Protect RDS instance from accidental deletion."
  type        = bool
  default     = true
}

variable "web_origins" {
  description = "Allowed frontend origin(s) for API CORS (WEB_ORIGIN) and S3 presigned upload CORS."
  type        = list(string)
  default     = ["http://localhost:3000"]
}

variable "acm_certificate_arn" {
  description = "ARN of an ACM TLS certificate in var.aws_region for the ALB HTTPS listener. Optional when use_cloudfront_https = true."
  type        = string
  default     = ""
}

variable "use_cloudfront_https" {
  description = "Place Amazon CloudFront in front of the ALB to provide free HTTPS (https://*.cloudfront.net) without a custom domain or ACM certificate."
  type        = bool
  default     = true
}

variable "ecs_cpu" {
  description = "Fargate task CPU units (e.g., 256, 512, 1024)."
  type        = number
  default     = 512
}

variable "ecs_memory" {
  description = "Fargate task memory in MiB (e.g., 512, 1024, 2048)."
  type        = number
  default     = 1024
}

variable "ecs_desired_count" {
  description = "Desired number of running API Fargate tasks."
  type        = number
  default     = 1
}

variable "container_image_tag" {
  description = "Initial ECR image tag for the API and migrator task definitions."
  type        = string
  default     = "latest"
}

variable "log_retention_days" {
  description = "CloudWatch log retention in days."
  type        = number
  default     = 30
}

variable "gemini_resume_processing_enabled" {
  description = "Allow sending minimized resume text to Gemini after reviewing provider terms and user notices."
  type        = bool
  default     = false
}

variable "enable_waf" {
  description = "Enable AWS WAF v2 managed rules and rate-based protection on the ALB."
  type        = bool
  default     = true
}

variable "monthly_budget_limit_usd" {
  description = "Monthly AWS Budget alert threshold in USD."
  type        = number
  default     = 50
}

variable "budget_alert_emails" {
  description = "Email addresses notified when AWS spending reaches 80% or 100% of monthly_budget_limit_usd."
  type        = list(string)
  default     = []
}

variable "github_repository" {
  description = "GitHub repository in 'owner/repo' format allowed to assume the CI/CD OIDC deploy role (optional)."
  type        = string
  default     = ""
}

variable "create_github_oidc_provider" {
  description = "Set true if the AWS account does not already have an IAM OIDC provider for token.actions.githubusercontent.com."
  type        = bool
  default     = false
}
