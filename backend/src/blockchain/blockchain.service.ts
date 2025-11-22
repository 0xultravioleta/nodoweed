import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ethers, Contract, Wallet, Provider, JsonRpcProvider } from 'ethers';

// ABI fragments for contract interactions
const ROLE_REGISTRY_ABI = [
  'function assignRole(bytes32 role, address account)',
  'function removeRole(bytes32 role, address account)',
  'function hasRole(bytes32 role, address account) view returns (bool)',
  'function BREEDER_ROLE() view returns (bytes32)',
  'function GROWER_ROLE() view returns (bytes32)',
  'function ONG_ROLE() view returns (bytes32)',
  'function LAB_ROLE() view returns (bytes32)',
  'function REGULATOR_ROLE() view returns (bytes32)',
  'function MEDICAL_ROLE() view returns (bytes32)',
  'event RoleAssigned(bytes32 indexed role, address indexed account, address indexed assignedBy)',
  'event RoleRevoked(bytes32 indexed role, address indexed account, address indexed revokedBy)',
];

const GENETICS_REGISTRY_ABI = [
  'function registerGenetic(string name, uint8 chemotype, string countryCode, bytes32 inaseCertHash) returns (bytes32)',
  'function approveGenetic(bytes32 geneticId)',
  'function rejectGenetic(bytes32 geneticId)',
  'function getGenetic(bytes32 geneticId) view returns (tuple(bytes32 geneticId, address breeder, uint8 status, string countryCode, bytes32 inaseCertHash, uint8 chemotype, string name, uint64 createdAt, uint64 updatedAt, bool exists))',
  'function getChemotype(bytes32 geneticId) view returns (uint8)',
  'function isApproved(bytes32 geneticId) view returns (bool)',
  'event GeneticRegistered(bytes32 indexed geneticId, address indexed breeder, string name, uint8 chemotype, string countryCode)',
  'event GeneticStatusUpdated(bytes32 indexed geneticId, uint8 oldStatus, uint8 newStatus, address indexed updatedBy)',
];

const BATCH_TOKEN_ABI = [
  'function createBatch(uint8 batchType, bytes32 geneticId, bytes32 metadataHash, uint256 amount, uint256 parentBatchId) returns (uint256)',
  'function getBatch(uint256 batchId) view returns (tuple(uint8 batchType, bytes32 geneticId, bytes32 metadataHash, address creator, uint64 createdAt, uint256 parentBatchId, bool exists))',
  'function getBatchChemotype(uint256 batchId) view returns (uint8)',
  'function balanceOf(address account, uint256 id) view returns (uint256)',
  'event BatchCreated(uint256 indexed batchId, uint8 batchType, bytes32 indexed geneticId, address indexed creator, uint256 amount, uint256 parentBatchId)',
  'event BatchTransferred(uint256 indexed batchId, address indexed from, address indexed to, uint256 amount)',
];

const LAB_TEST_REGISTRY_ABI = [
  'function registerTest(uint256 batchId, bytes32 reportHash, uint16 thcTotal, uint16 cbdTotal, uint8 sampleIndex, uint16 sampleWeight) returns (uint256)',
  'function getTest(uint256 testId) view returns (tuple(uint256 testId, uint256 batchId, address lab, uint64 timestamp, bytes32 reportHash, uint16 thcTotal, uint16 cbdTotal, uint8 sampleIndex, uint16 sampleWeight, bool exists))',
  'function getTestsForBatch(uint256 batchId) view returns (uint256[])',
  'function calculateThcStats(uint256 batchId) view returns (uint16 min, uint16 max, uint16 avg, uint256 count)',
  'event LabTestRegistered(uint256 indexed testId, uint256 indexed batchId, address indexed lab, uint16 thcTotal, uint16 cbdTotal, uint8 sampleIndex)',
];

const CERTIFICATION_REGISTRY_ABI = [
  'function certifyBatch(uint256 batchId, string notes)',
  'function getCertification(uint256 batchId) view returns (tuple(uint8 status, uint16 thcCertified, uint16 cbdCertified, uint8 testCount, uint64 timestamp, address certifiedBy, string notes))',
  'function isCertified(uint256 batchId) view returns (bool)',
  'event BatchCertified(uint256 indexed batchId, uint16 thcCertified, uint16 cbdCertified, uint8 testCount, address indexed certifiedBy)',
  'event BatchMarkedInconsistent(uint256 indexed batchId, uint16 thcMin, uint16 thcMax, uint16 delta, address indexed markedBy)',
];

const PRESCRIPTION_REGISTRY_ABI = [
  'function issuePrescription(bytes32 patientIdHash, uint8 chemotypeAllowed, uint64 validFrom, uint64 validUntil)',
  'function updatePrescription(bytes32 patientIdHash, uint8 chemotypeAllowed, uint64 validUntil)',
  'function revokePrescription(bytes32 patientIdHash)',
  'function getPrescription(bytes32 patientIdHash) view returns (tuple(uint8 chemotypeAllowed, uint64 validFrom, uint64 validUntil, bool active, address issuedBy, uint64 issuedAt, uint64 updatedAt))',
  'function canAccessChemotype(bytes32 patientIdHash, uint8 chemotype) view returns (bool)',
  'event PrescriptionIssued(bytes32 indexed patientIdHash, uint8 chemotypeAllowed, uint64 validFrom, uint64 validUntil, address indexed issuedBy)',
  'event PrescriptionUpdated(bytes32 indexed patientIdHash, uint8 chemotypeAllowed, uint64 validUntil, address indexed updatedBy)',
  'event PrescriptionRevoked(bytes32 indexed patientIdHash, address indexed revokedBy)',
];

const ONG_DISPENSE_ABI = [
  'function dispense(bytes32 patientIdHash, uint256 batchId, uint256 amount, bytes32 metadataHash) returns (uint256)',
  'function checkDispensability(bytes32 patientIdHash, uint256 batchId) view returns (bool canDispense, string reason)',
  'function getDispensation(uint256 dispensationId) view returns (tuple(uint256 dispensationId, bytes32 patientIdHash, uint256 batchId, uint256 amount, uint8 chemotype, address dispensedBy, uint64 timestamp, bytes32 metadataHash))',
  'function getPatientDispensations(bytes32 patientIdHash) view returns (uint256[])',
  'event ProductDispensed(uint256 indexed dispensationId, bytes32 indexed patientIdHash, uint256 indexed batchId, uint256 amount, uint8 chemotype, address dispensedBy)',
];

@Injectable()
export class BlockchainService implements OnModuleInit {
  private provider: Provider;
  private signer: Wallet | null = null;

  public roleRegistry: Contract | null = null;
  public geneticsRegistry: Contract | null = null;
  public batchToken: Contract | null = null;
  public labTestRegistry: Contract | null = null;
  public certificationRegistry: Contract | null = null;
  public prescriptionRegistry: Contract | null = null;
  public ongDispense: Contract | null = null;

  constructor(private configService: ConfigService) {
    const rpcUrl = this.configService.get<string>('RPC_URL');
    this.provider = new JsonRpcProvider(rpcUrl);

    const privateKey = this.configService.get<string>('SIGNER_PRIVATE_KEY');
    if (privateKey) {
      this.signer = new Wallet(privateKey, this.provider);
    }
  }

  async onModuleInit() {
    await this.initializeContracts();
  }

  private async initializeContracts() {
    const signerOrProvider = this.signer || this.provider;

    const roleRegistryAddr = this.configService.get<string>('ROLE_REGISTRY_ADDRESS');
    if (roleRegistryAddr) {
      this.roleRegistry = new Contract(roleRegistryAddr, ROLE_REGISTRY_ABI, signerOrProvider);
    }

    const geneticsAddr = this.configService.get<string>('GENETICS_REGISTRY_ADDRESS');
    if (geneticsAddr) {
      this.geneticsRegistry = new Contract(geneticsAddr, GENETICS_REGISTRY_ABI, signerOrProvider);
    }

    const batchTokenAddr = this.configService.get<string>('BATCH_TOKEN_ADDRESS');
    if (batchTokenAddr) {
      this.batchToken = new Contract(batchTokenAddr, BATCH_TOKEN_ABI, signerOrProvider);
    }

    const labTestAddr = this.configService.get<string>('LAB_TEST_REGISTRY_ADDRESS');
    if (labTestAddr) {
      this.labTestRegistry = new Contract(labTestAddr, LAB_TEST_REGISTRY_ABI, signerOrProvider);
    }

    const certAddr = this.configService.get<string>('CERTIFICATION_REGISTRY_ADDRESS');
    if (certAddr) {
      this.certificationRegistry = new Contract(certAddr, CERTIFICATION_REGISTRY_ABI, signerOrProvider);
    }

    const prescriptionAddr = this.configService.get<string>('PRESCRIPTION_REGISTRY_ADDRESS');
    if (prescriptionAddr) {
      this.prescriptionRegistry = new Contract(prescriptionAddr, PRESCRIPTION_REGISTRY_ABI, signerOrProvider);
    }

    const dispenseAddr = this.configService.get<string>('ONG_DISPENSE_ADDRESS');
    if (dispenseAddr) {
      this.ongDispense = new Contract(dispenseAddr, ONG_DISPENSE_ABI, signerOrProvider);
    }
  }

  getProvider(): Provider {
    return this.provider;
  }

  async getCurrentBlock(): Promise<number> {
    return this.provider.getBlockNumber();
  }

  // Helper to hash patient ID (should be done with local salt off-chain in production)
  hashPatientId(patientId: string, salt: string): string {
    return ethers.keccak256(ethers.toUtf8Bytes(patientId + salt));
  }
}
