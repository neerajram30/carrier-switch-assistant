resource "aws_cloudwatch_log_group" "api" {
  name              = "/ecs/${local.name_prefix}-api"
  retention_in_days = var.log_retention_days
}

resource "aws_ecs_cluster" "main" {
  name = "${local.name_prefix}-cluster"

  setting {
    name  = "containerInsights"
    value = "disabled"
  }
}

locals {
  ecs_subnet_ids   = var.use_nat_gateway ? aws_subnet.private[*].id : aws_subnet.public[*].id
  api_image_uri    = "${aws_ecr_repository.api.repository_url}:${var.container_image_tag}"
  migrator_img_uri = "${aws_ecr_repository.api.repository_url}:migrator-${var.container_image_tag}"
  db_secret_arn    = aws_secretsmanager_secret.db.arn
  api_secret_arn   = aws_secretsmanager_secret.api.arn
}

resource "aws_ecs_task_definition" "api" {
  family                   = "${local.name_prefix}-api"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = var.ecs_cpu
  memory                   = var.ecs_memory
  execution_role_arn       = aws_iam_role.ecs_execution.arn
  task_role_arn            = aws_iam_role.ecs_task.arn

  container_definitions = jsonencode([
    {
      name      = "api"
      image     = local.api_image_uri
      essential = true
      portMappings = [
        {
          containerPort = 3001
          hostPort      = 3001
          protocol      = "tcp"
        }
      ]
      environment = [
        { name = "NODE_ENV", value = "production" },
        { name = "GEMINI_RESUME_PROCESSING_ENABLED", value = tostring(var.gemini_resume_processing_enabled) },
        { name = "PORT", value = "3001" },
        { name = "STORAGE_PROVIDER", value = "s3" },
        { name = "S3_BUCKET", value = aws_s3_bucket.resumes.bucket },
        { name = "S3_REGION", value = var.aws_region },
        { name = "S3_PRESIGN_EXPIRES_SECONDS", value = "300" },
        { name = "WEB_ORIGIN", value = join(",", var.web_origins) },
      ]
      secrets = [
        { name = "DATABASE_URL", valueFrom = "${local.db_secret_arn}:DATABASE_URL::" },
        { name = "AUTH_SECRET", valueFrom = "${local.api_secret_arn}:AUTH_SECRET::" },
        { name = "SETTINGS_ENCRYPTION_KEY", valueFrom = "${local.api_secret_arn}:SETTINGS_ENCRYPTION_KEY::" },
        { name = "GEMINI_API_KEY", valueFrom = "${local.api_secret_arn}:GEMINI_API_KEY::" },
      ]
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.api.name
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "api"
        }
      }
    }
  ])
}

resource "aws_ecs_task_definition" "migrator" {
  family                   = "${local.name_prefix}-migrator"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = 256
  memory                   = 512
  execution_role_arn       = aws_iam_role.migrator_execution.arn
  task_role_arn            = aws_iam_role.migrator_task.arn

  container_definitions = jsonencode([
    {
      name      = "migrator"
      image     = local.migrator_img_uri
      essential = true
      command   = ["node_modules/.bin/prisma", "migrate", "deploy", "--schema=apps/api/prisma/schema.prisma"]
      secrets = [
        { name = "DATABASE_URL", valueFrom = "${local.db_secret_arn}:DATABASE_URL::" },
      ]
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.api.name
          "awslogs-region"        = var.aws_region
          "awslogs-stream-prefix" = "migrator"
        }
      }
    }
  ])
}

resource "aws_ecs_service" "api" {
  name            = "${local.name_prefix}-api"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.api.arn
  desired_count   = var.ecs_desired_count
  launch_type     = "FARGATE"

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  network_configuration {
    subnets          = local.ecs_subnet_ids
    security_groups  = [aws_security_group.ecs_api.id]
    assign_public_ip = !var.use_nat_gateway
  }

  load_balancer {
    target_group_arn = aws_lb_target_group.api.arn
    container_name   = "api"
    container_port   = 3001
  }

  lifecycle {
    ignore_changes = [task_definition]
  }

  depends_on = [
    aws_lb_listener.https_direct,
    aws_lb_listener.https_cloudfront,
    aws_lb_listener.http_cloudfront,
    aws_lb_listener.http_bootstrap,
  ]
}
