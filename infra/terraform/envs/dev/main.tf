# Development Environment Configuration

module "nodoweed" {
  source = "../../"

  aws_region  = "us-east-1"
  environment = "dev"

  # Network
  vpc_cidr = "10.0.0.0/16"

  # Database
  db_name           = "nodoweed_dev"
  db_username       = "nodoweed_admin"
  db_password       = var.db_password  # Pass via TF_VAR_db_password
  db_instance_class = "db.t3.micro"

  # ECS
  backend_image         = var.backend_image
  backend_cpu           = 256
  backend_memory        = 512
  backend_desired_count = 1

  # Blockchain
  rpc_url = "https://api.avax-test.network/ext/bc/C/rpc"

  # Contract addresses (update after deployment)
  role_registry_address          = var.role_registry_address
  genetics_registry_address      = var.genetics_registry_address
  batch_token_address            = var.batch_token_address
  lab_test_registry_address      = var.lab_test_registry_address
  certification_registry_address = var.certification_registry_address
  prescription_registry_address  = var.prescription_registry_address
  ong_dispense_address           = var.ong_dispense_address
}

variable "db_password" {
  type      = string
  sensitive = true
}

variable "backend_image" {
  type    = string
  default = "nodoweed/backend:latest"
}

variable "role_registry_address" {
  type    = string
  default = ""
}

variable "genetics_registry_address" {
  type    = string
  default = ""
}

variable "batch_token_address" {
  type    = string
  default = ""
}

variable "lab_test_registry_address" {
  type    = string
  default = ""
}

variable "certification_registry_address" {
  type    = string
  default = ""
}

variable "prescription_registry_address" {
  type    = string
  default = ""
}

variable "ong_dispense_address" {
  type    = string
  default = ""
}

output "api_endpoint" {
  value = module.nodoweed.api_endpoint
}

output "frontend_url" {
  value = module.nodoweed.frontend_url
}
