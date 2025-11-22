# NoDoWeed Infrastructure Variables

variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "us-east-1"
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "dev"
}

# Network
variable "vpc_cidr" {
  description = "VPC CIDR block"
  type        = string
  default     = "10.0.0.0/16"
}

# Database
variable "db_name" {
  description = "Database name"
  type        = string
  default     = "nodoweed"
}

variable "db_username" {
  description = "Database username"
  type        = string
  default     = "nodoweed_admin"
}

variable "db_password" {
  description = "Database password"
  type        = string
  sensitive   = true
}

variable "db_instance_class" {
  description = "RDS instance class"
  type        = string
  default     = "db.t3.micro"
}

# ECS
variable "backend_image" {
  description = "Backend Docker image"
  type        = string
  default     = "nodoweed/backend:latest"
}

variable "backend_cpu" {
  description = "Backend CPU units"
  type        = number
  default     = 256
}

variable "backend_memory" {
  description = "Backend memory (MB)"
  type        = number
  default     = 512
}

variable "backend_desired_count" {
  description = "Number of backend tasks"
  type        = number
  default     = 1
}

# Blockchain
variable "rpc_url" {
  description = "Blockchain RPC URL"
  type        = string
  default     = "https://api.avax-test.network/ext/bc/C/rpc"
}

# Contract addresses (set after deployment)
variable "role_registry_address" {
  description = "RoleRegistry contract address"
  type        = string
  default     = ""
}

variable "genetics_registry_address" {
  description = "GeneticsRegistry contract address"
  type        = string
  default     = ""
}

variable "batch_token_address" {
  description = "BatchToken contract address"
  type        = string
  default     = ""
}

variable "lab_test_registry_address" {
  description = "LabTestRegistry contract address"
  type        = string
  default     = ""
}

variable "certification_registry_address" {
  description = "BatchCertificationRegistry contract address"
  type        = string
  default     = ""
}

variable "prescription_registry_address" {
  description = "PrescriptionRegistry contract address"
  type        = string
  default     = ""
}

variable "ong_dispense_address" {
  description = "OngDispense contract address"
  type        = string
  default     = ""
}
