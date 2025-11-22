# NoDoWeed Infrastructure - Main Configuration
# Cannabis Traceability System on AWS

terraform {
  required_version = ">= 1.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # Uncomment for remote state
  # backend "s3" {
  #   bucket         = "nodoweed-terraform-state"
  #   key            = "terraform.tfstate"
  #   region         = "us-east-1"
  #   dynamodb_table = "nodoweed-terraform-locks"
  #   encrypt        = true
  # }
}

provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      Project     = "NoDoWeed"
      Environment = var.environment
      ManagedBy   = "Terraform"
    }
  }
}

# Data sources
data "aws_availability_zones" "available" {
  state = "available"
}

data "aws_caller_identity" "current" {}

# Locals
locals {
  name_prefix = "nodoweed-${var.environment}"
  azs         = slice(data.aws_availability_zones.available.names, 0, 2)
}

# Modules
module "network" {
  source = "./modules/network"

  name_prefix = local.name_prefix
  vpc_cidr    = var.vpc_cidr
  azs         = local.azs
}

module "rds" {
  source = "./modules/rds"

  name_prefix        = local.name_prefix
  vpc_id             = module.network.vpc_id
  private_subnet_ids = module.network.private_subnet_ids
  db_name            = var.db_name
  db_username        = var.db_username
  db_password        = var.db_password
  instance_class     = var.db_instance_class
}

module "ecs" {
  source = "./modules/ecs"

  name_prefix        = local.name_prefix
  vpc_id             = module.network.vpc_id
  public_subnet_ids  = module.network.public_subnet_ids
  private_subnet_ids = module.network.private_subnet_ids

  # Backend configuration
  backend_image       = var.backend_image
  backend_cpu         = var.backend_cpu
  backend_memory      = var.backend_memory
  backend_desired_count = var.backend_desired_count

  # Environment variables
  database_url = module.rds.connection_string
  rpc_url      = var.rpc_url

  # Contract addresses
  role_registry_address        = var.role_registry_address
  genetics_registry_address    = var.genetics_registry_address
  batch_token_address          = var.batch_token_address
  lab_test_registry_address    = var.lab_test_registry_address
  certification_registry_address = var.certification_registry_address
  prescription_registry_address = var.prescription_registry_address
  ong_dispense_address         = var.ong_dispense_address
}

module "frontend" {
  source = "./modules/frontend"

  name_prefix = local.name_prefix
  api_url     = module.ecs.api_endpoint
}

# Outputs
output "vpc_id" {
  description = "VPC ID"
  value       = module.network.vpc_id
}

output "api_endpoint" {
  description = "Backend API endpoint"
  value       = module.ecs.api_endpoint
}

output "frontend_url" {
  description = "Frontend CloudFront URL"
  value       = module.frontend.cloudfront_url
}

output "database_endpoint" {
  description = "RDS endpoint"
  value       = module.rds.endpoint
  sensitive   = true
}
