# NoDoWeed Contracts

Smart contracts for the cannabis traceability system.

## Contracts Overview

### RoleRegistry.sol
Central role management based on OpenZeppelin AccessControl.
- Roles: BREEDER, GROWER, ONG, LAB, REGULATOR, MEDICAL, INDUSTRIAL
- Admin can assign/revoke roles
- Batch role assignment supported

### GeneticsRegistry.sol
Registry for cannabis genetic strains.
- Breeders register genetics with name, chemotype (1/2/3), country code
- Regulators approve/reject genetics
- Links to INASE certificate hash (IPFS)

### BatchToken.sol (ERC-1155)
Token representing cannabis batches through the supply chain.
- 13 batch types (Seed, Clone, Crop, Harvest, Inflorescence, Extracts, Products)
- Each batch linked to approved genetic
- Supports parent-child relationships for derived batches

### LabTestRegistry.sol
Chromatographic test results storage.
- Up to 3 tests per batch (samples 1, 2, 3)
- Stores THC/CBD percentages (×10 for precision)
- Links to full lab report (IPFS hash)

### BatchCertificationRegistry.sol
Batch certification based on test consistency.
- Requires 2-3 tests per batch
- Certifies if THC variance ≤ 1%
- Records certified THC/CBD average

### PrescriptionRegistry.sol
Medical prescriptions with chemotype access control.
- Patient IDs are hashed (privacy)
- Prescriptions specify allowed chemotype (1, 2, or 3)
- Validity period (from/until)
- Prepared for future ZK integration

### OngDispense.sol
Product dispensation with access control.
- Checks patient prescription chemotype
- Verifies batch certification
- Records dispensation history
- Blocks unauthorized chemotype access

## Development

```bash
# Install dependencies
npm install

# Compile contracts
npm run compile

# Run tests
npm run test

# Run tests with coverage
npm run test:coverage

# Deploy to local network
npm run node  # In one terminal
npm run deploy:local  # In another

# Deploy to Fuji testnet
npm run deploy:fuji
```

## Configuration

Create `.env` file:

```
PRIVATE_KEY=0x...
FUJI_RPC_URL=https://api.avax-test.network/ext/bc/C/rpc
SNOWTRACE_API_KEY=...
```

## Test Coverage

Tests cover:
- Role assignment and revocation
- Genetic registration and approval
- Batch creation for all types
- Lab test registration (duplicates blocked)
- THC statistics calculation
- Batch certification (consistent/inconsistent)
- Prescription issuance and revocation
- Chemotype access control
- Full traceability flow

## Gas Optimization

- viaIR compiler enabled
- Optimizer runs: 200
- Struct packing for storage efficiency

## Security Considerations

- All contracts use OpenZeppelin libraries
- Role-based access control
- No personal data on-chain (hashed IDs only)
- Input validation on all functions
