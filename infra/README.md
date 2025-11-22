# NoDoWeed Infrastructure

AWS infrastructure as code using Terraform.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         CloudFront                           │
│                    (Frontend CDN)                            │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                         S3 Bucket                            │
│                    (Static Frontend)                         │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                     Application Load Balancer                │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                        ECS Fargate                           │
│                    (Backend API + Indexer)                   │
│               ┌─────────────────────────────┐                │
│               │  Private Subnet             │                │
│               │  ┌─────────┐               │                │
│               │  │ Backend │               │                │
│               │  │ Service │               │                │
│               │  └─────────┘               │                │
│               └─────────────────────────────┘                │
└─────────────────────────────────────────────────────────────┘
                              │
┌─────────────────────────────────────────────────────────────┐
│                        RDS PostgreSQL                        │
│                    (Private Subnet)                          │
└─────────────────────────────────────────────────────────────┘
```

## Modules

### Network (`modules/network`)
- VPC with public and private subnets
- Internet Gateway for public access
- NAT Gateway for private subnet internet
- Route tables and associations

### RDS (`modules/rds`)
- PostgreSQL 15 instance
- Private subnet placement
- Encrypted storage
- Automatic backups

### ECS (`modules/ecs`)
- Fargate cluster
- Backend service with ALB
- CloudWatch logs
- Environment configuration

### Frontend (`modules/frontend`)
- S3 bucket for static files
- CloudFront distribution
- HTTPS redirect
- SPA routing (404 → index.html)

## Usage

### Prerequisites
- AWS CLI configured
- Terraform >= 1.0
- AWS account with appropriate permissions

### Deploy Development Environment

```bash
cd terraform/envs/dev

# Copy and configure variables
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your values

# Initialize Terraform
terraform init

# Review changes
terraform plan

# Apply infrastructure
terraform apply
```

### Variables

Required variables in `terraform.tfvars`:

```hcl
db_password = "secure-password"
backend_image = "your-ecr-repo/backend:latest"

# Contract addresses (after deployment)
role_registry_address = "0x..."
genetics_registry_address = "0x..."
batch_token_address = "0x..."
lab_test_registry_address = "0x..."
certification_registry_address = "0x..."
prescription_registry_address = "0x..."
ong_dispense_address = "0x..."
```

### Outputs

After deployment:
- `api_endpoint` - Backend API URL
- `frontend_url` - CloudFront distribution URL
- `database_endpoint` - RDS endpoint (sensitive)

## Remote State (Recommended for Production)

Uncomment in `main.tf`:

```hcl
backend "s3" {
  bucket         = "nodoweed-terraform-state"
  key            = "terraform.tfstate"
  region         = "us-east-1"
  dynamodb_table = "nodoweed-terraform-locks"
  encrypt        = true
}
```

Create S3 bucket and DynamoDB table first.

## Environment Separation

```
terraform/
├── modules/           # Reusable modules
├── main.tf           # Root configuration
├── variables.tf      # Variable definitions
└── envs/
    ├── dev/          # Development
    ├── staging/      # Staging
    └── prod/         # Production
```

Each environment has its own state and configuration.

## Costs Estimate (Dev Environment)

- ECS Fargate (256 CPU, 512 MB): ~$10/month
- RDS t3.micro: ~$15/month
- NAT Gateway: ~$35/month
- CloudFront: ~$1/month (low traffic)
- S3: ~$1/month

**Total: ~$60/month** (can be reduced by removing NAT Gateway for dev)

## Security Considerations

- RDS in private subnet only
- ECS tasks in private subnet with NAT
- ALB accepts HTTP/HTTPS from anywhere
- Security groups restrict internal traffic
- Database password via Terraform variable (use Secrets Manager for prod)

## Destroy Infrastructure

```bash
terraform destroy
```

**Warning**: This will delete all resources including the database.
