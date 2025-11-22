# NoDoWeed Backend

REST API and blockchain event indexer for the cannabis traceability system.

## Stack

- **Framework**: NestJS
- **Database**: PostgreSQL + Prisma ORM
- **Blockchain**: ethers.js v6
- **Documentation**: Swagger/OpenAPI

## Setup

```bash
# Install dependencies
npm install

# Copy environment file
cp .env.example .env

# Edit .env with your configuration:
# - DATABASE_URL
# - Contract addresses
# - RPC URL

# Generate Prisma client
npm run generate

# Push schema to database
npm run db:push

# Run migrations (production)
npm run migrate:deploy

# Start development server
npm run dev

# Build for production
npm run build
npm run start:prod
```

## API Documentation

Once running, access Swagger docs at:
```
http://localhost:3001/api
```

## Endpoints

### Genetics
- `POST /genetics` - Register genetic (breeder)
- `GET /genetics` - List genetics (filter by status, chemotype)
- `GET /genetics/:id` - Get genetic details
- `PATCH /genetics/:id/approve` - Approve genetic (regulator)
- `PATCH /genetics/:id/reject` - Reject genetic (regulator)

### Batches
- `POST /batches` - Create batch
- `GET /batches` - List batches
- `GET /batches/:id` - Get batch with genetics, tests, certification

### Lab Tests
- `POST /labtests` - Register test (lab)
- `GET /labtests/batch/:batchId` - Get tests for batch
- `GET /labtests/batch/:batchId/stats` - Get THC statistics

### Certifications
- `POST /certifications/:batchId` - Certify batch (regulator)
- `GET /certifications` - List certifications
- `GET /certifications/:batchId` - Get certification

### Prescriptions
- `POST /prescriptions` - Issue prescription (medical)
- `GET /prescriptions/:patientIdHash` - Get prescription
- `PATCH /prescriptions/:patientIdHash/revoke` - Revoke
- `GET /prescriptions/:patientIdHash/check-access` - Check chemotype access

### Dispense
- `POST /dispense` - Dispense product (ONG)
- `GET /dispense/check` - Check dispensability
- `GET /dispense/available/:patientIdHash` - Get available products
- `GET /dispense/history/:patientIdHash` - Get dispensation history

## Event Indexer

The indexer service runs automatically and syncs blockchain events to PostgreSQL:

- GeneticRegistered / GeneticStatusUpdated
- BatchCreated / BatchTransferred
- LabTestRegistered
- BatchCertified / BatchMarkedInconsistent
- PrescriptionIssued / PrescriptionRevoked
- ProductDispensed

Configure indexer in `.env`:
```
INDEXER_START_BLOCK=0
INDEXER_POLL_INTERVAL=5000
```

## Database Schema

Main tables:
- `genetics` - Genetic strains
- `batches` - Product batches
- `lab_tests` - Chromatographic results
- `certifications` - Batch certifications
- `prescriptions` - Medical prescriptions
- `dispensations` - Dispensation records
- `sync_state` - Indexer sync state

## Project Structure

```
src/
├── app.module.ts
├── main.ts
├── prisma/              # Database service
├── blockchain/          # Contract interactions
├── genetics/            # Genetics module
├── batches/             # Batches module
├── labtests/            # Lab tests module
├── certifications/      # Certifications module
├── prescriptions/       # Prescriptions module
├── dispense/            # Dispensation module
└── indexer/             # Event indexer
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| DATABASE_URL | PostgreSQL connection string |
| PORT | API port (default: 3001) |
| RPC_URL | Blockchain RPC endpoint |
| CHAIN_ID | Chain ID (43113 for Fuji) |
| SIGNER_PRIVATE_KEY | For transactions |
| *_ADDRESS | Contract addresses |
| INDEXER_START_BLOCK | Block to start indexing |
| INDEXER_POLL_INTERVAL | Poll interval in ms |
