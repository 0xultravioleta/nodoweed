import { expect } from "chai";
import { ethers } from "hardhat";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import {
  RoleRegistry,
  GeneticsRegistry,
  BatchToken,
  LabTestRegistry,
  BatchCertificationRegistry,
  PrescriptionRegistry,
  OngDispense,
} from "../typechain-types";

describe("Cannabis Traceability System", function () {
  let roleRegistry: RoleRegistry;
  let geneticsRegistry: GeneticsRegistry;
  let batchToken: BatchToken;
  let labTestRegistry: LabTestRegistry;
  let certificationRegistry: BatchCertificationRegistry;
  let prescriptionRegistry: PrescriptionRegistry;
  let ongDispense: OngDispense;

  let admin: HardhatEthersSigner;
  let breeder: HardhatEthersSigner;
  let grower: HardhatEthersSigner;
  let lab: HardhatEthersSigner;
  let regulator: HardhatEthersSigner;
  let medical: HardhatEthersSigner;
  let ong: HardhatEthersSigner;
  let patient: HardhatEthersSigner;

  beforeEach(async function () {
    [admin, breeder, grower, lab, regulator, medical, ong, patient] = await ethers.getSigners();

    // Deploy RoleRegistry
    const RoleRegistryFactory = await ethers.getContractFactory("RoleRegistry");
    roleRegistry = await RoleRegistryFactory.deploy(admin.address);

    // Deploy GeneticsRegistry
    const GeneticsRegistryFactory = await ethers.getContractFactory("GeneticsRegistry");
    geneticsRegistry = await GeneticsRegistryFactory.deploy(await roleRegistry.getAddress());

    // Deploy BatchToken
    const BatchTokenFactory = await ethers.getContractFactory("BatchToken");
    batchToken = await BatchTokenFactory.deploy(
      await roleRegistry.getAddress(),
      await geneticsRegistry.getAddress(),
      "https://api.nodoweed.org/metadata/{id}.json"
    );

    // Deploy LabTestRegistry
    const LabTestRegistryFactory = await ethers.getContractFactory("LabTestRegistry");
    labTestRegistry = await LabTestRegistryFactory.deploy(
      await roleRegistry.getAddress(),
      await batchToken.getAddress()
    );

    // Deploy BatchCertificationRegistry
    const CertificationFactory = await ethers.getContractFactory("BatchCertificationRegistry");
    certificationRegistry = await CertificationFactory.deploy(
      await roleRegistry.getAddress(),
      await labTestRegistry.getAddress()
    );

    // Deploy PrescriptionRegistry
    const PrescriptionFactory = await ethers.getContractFactory("PrescriptionRegistry");
    prescriptionRegistry = await PrescriptionFactory.deploy(await roleRegistry.getAddress());

    // Deploy OngDispense
    const OngDispenseFactory = await ethers.getContractFactory("OngDispense");
    ongDispense = await OngDispenseFactory.deploy(
      await roleRegistry.getAddress(),
      await batchToken.getAddress(),
      await geneticsRegistry.getAddress(),
      await prescriptionRegistry.getAddress(),
      await certificationRegistry.getAddress()
    );

    // Assign roles
    await roleRegistry.assignRole(await roleRegistry.BREEDER_ROLE(), breeder.address);
    await roleRegistry.assignRole(await roleRegistry.GROWER_ROLE(), grower.address);
    await roleRegistry.assignRole(await roleRegistry.LAB_ROLE(), lab.address);
    await roleRegistry.assignRole(await roleRegistry.REGULATOR_ROLE(), regulator.address);
    await roleRegistry.assignRole(await roleRegistry.MEDICAL_ROLE(), medical.address);
    await roleRegistry.assignRole(await roleRegistry.ONG_ROLE(), ong.address);
  });

  describe("RoleRegistry", function () {
    it("should assign roles correctly", async function () {
      expect(await roleRegistry.hasRole(await roleRegistry.BREEDER_ROLE(), breeder.address)).to.be.true;
      expect(await roleRegistry.hasRole(await roleRegistry.LAB_ROLE(), lab.address)).to.be.true;
    });

    it("should prevent unauthorized role assignment", async function () {
      await expect(
        roleRegistry.connect(breeder).assignRole(await roleRegistry.LAB_ROLE(), patient.address)
      ).to.be.reverted;
    });

    it("should batch assign roles", async function () {
      const addresses = [patient.address];
      await roleRegistry.batchAssignRole(await roleRegistry.GROWER_ROLE(), addresses);
      expect(await roleRegistry.hasRole(await roleRegistry.GROWER_ROLE(), patient.address)).to.be.true;
    });
  });

  describe("GeneticsRegistry", function () {
    it("should allow breeder to register genetic", async function () {
      const tx = await geneticsRegistry.connect(breeder).registerGenetic(
        "Charlotte's Web",
        3, // CBD dominant
        "AR",
        ethers.keccak256(ethers.toUtf8Bytes("inase-cert-hash"))
      );

      const receipt = await tx.wait();
      expect(receipt).to.not.be.null;

      // Get the genetic ID from events
      const event = receipt!.logs.find((log) => {
        try {
          return geneticsRegistry.interface.parseLog({ topics: log.topics as string[], data: log.data })?.name === "GeneticRegistered";
        } catch {
          return false;
        }
      });
      expect(event).to.not.be.undefined;
    });

    it("should prevent non-breeder from registering genetic", async function () {
      await expect(
        geneticsRegistry.connect(patient).registerGenetic("Test", 1, "AR", ethers.ZeroHash)
      ).to.be.revertedWith("GeneticsRegistry: caller is not a breeder");
    });

    it("should allow regulator to approve genetic", async function () {
      // Register genetic
      const tx = await geneticsRegistry.connect(breeder).registerGenetic(
        "OG Kush",
        1,
        "AR",
        ethers.keccak256(ethers.toUtf8Bytes("cert"))
      );
      const receipt = await tx.wait();

      // Get genetic ID
      const event = receipt!.logs.find((log) => {
        try {
          const parsed = geneticsRegistry.interface.parseLog({ topics: log.topics as string[], data: log.data });
          return parsed?.name === "GeneticRegistered";
        } catch {
          return false;
        }
      });
      const parsed = geneticsRegistry.interface.parseLog({
        topics: event!.topics as string[],
        data: event!.data,
      });
      const geneticId = parsed!.args[0];

      // Approve
      await geneticsRegistry.connect(regulator).approveGenetic(geneticId);

      const genetic = await geneticsRegistry.getGenetic(geneticId);
      expect(genetic.status).to.equal(1); // Approved
    });

    it("should return correct chemotype", async function () {
      const tx = await geneticsRegistry.connect(breeder).registerGenetic("Test CBD", 3, "AR", ethers.ZeroHash);
      const receipt = await tx.wait();

      const event = receipt!.logs.find((log) => {
        try {
          return geneticsRegistry.interface.parseLog({ topics: log.topics as string[], data: log.data })?.name === "GeneticRegistered";
        } catch {
          return false;
        }
      });
      const parsed = geneticsRegistry.interface.parseLog({
        topics: event!.topics as string[],
        data: event!.data,
      });
      const geneticId = parsed!.args[0];

      const chemotype = await geneticsRegistry.getChemotype(geneticId);
      expect(chemotype).to.equal(3);
    });
  });

  describe("BatchToken", function () {
    let geneticId: string;

    beforeEach(async function () {
      // Create and approve genetic
      const tx = await geneticsRegistry.connect(breeder).registerGenetic("Test Strain", 2, "AR", ethers.ZeroHash);
      const receipt = await tx.wait();

      const event = receipt!.logs.find((log) => {
        try {
          return geneticsRegistry.interface.parseLog({ topics: log.topics as string[], data: log.data })?.name === "GeneticRegistered";
        } catch {
          return false;
        }
      });
      const parsed = geneticsRegistry.interface.parseLog({
        topics: event!.topics as string[],
        data: event!.data,
      });
      geneticId = parsed!.args[0];

      await geneticsRegistry.connect(regulator).approveGenetic(geneticId);
    });

    it("should allow breeder to create seed batch", async function () {
      const metadataHash = ethers.keccak256(ethers.toUtf8Bytes("seed-metadata"));

      await expect(
        batchToken.connect(breeder).createBatch(
          0, // Seed
          geneticId,
          metadataHash,
          1000, // 1000 seeds
          0 // No parent
        )
      ).to.emit(batchToken, "BatchCreated");

      const batch = await batchToken.getBatch(1);
      expect(batch.geneticId).to.equal(geneticId);
      expect(batch.batchType).to.equal(0);
    });

    it("should allow ONG to create medicinal product", async function () {
      const metadataHash = ethers.keccak256(ethers.toUtf8Bytes("oil-metadata"));

      await expect(
        batchToken.connect(ong).createBatch(
          11, // ProductMedicinal
          geneticId,
          metadataHash,
          500000, // 500g in milligrams
          0
        )
      ).to.emit(batchToken, "BatchCreated");
    });

    it("should prevent unauthorized batch creation", async function () {
      await expect(
        batchToken.connect(patient).createBatch(0, geneticId, ethers.ZeroHash, 100, 0)
      ).to.be.revertedWith("BatchToken: not authorized");
    });
  });

  describe("LabTestRegistry", function () {
    let batchId: number;
    let geneticId: string;

    beforeEach(async function () {
      // Create genetic
      const tx = await geneticsRegistry.connect(breeder).registerGenetic("Lab Test Strain", 1, "AR", ethers.ZeroHash);
      const receipt = await tx.wait();
      const event = receipt!.logs.find((log) => {
        try {
          return geneticsRegistry.interface.parseLog({ topics: log.topics as string[], data: log.data })?.name === "GeneticRegistered";
        } catch {
          return false;
        }
      });
      geneticId = geneticsRegistry.interface.parseLog({ topics: event!.topics as string[], data: event!.data })!.args[0];

      await geneticsRegistry.connect(regulator).approveGenetic(geneticId);

      // Create batch
      await batchToken.connect(ong).createBatch(
        4, // Inflorescence
        geneticId,
        ethers.ZeroHash,
        500000, // 500g
        0
      );
      batchId = 1;
    });

    it("should allow lab to register test", async function () {
      const reportHash = ethers.keccak256(ethers.toUtf8Bytes("lab-report"));

      await expect(
        labTestRegistry.connect(lab).registerTest(
          batchId,
          reportHash,
          180, // 18.0% THC
          50,  // 5.0% CBD
          1,   // Sample 1
          100  // 1g sample
        )
      ).to.emit(labTestRegistry, "LabTestRegistered");
    });

    it("should prevent duplicate sample index", async function () {
      const reportHash = ethers.keccak256(ethers.toUtf8Bytes("report"));

      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 180, 50, 1, 100);

      await expect(
        labTestRegistry.connect(lab).registerTest(batchId, reportHash, 185, 48, 1, 100)
      ).to.be.revertedWith("LabTestRegistry: sample index already exists");
    });

    it("should calculate THC statistics correctly", async function () {
      const reportHash = ethers.keccak256(ethers.toUtf8Bytes("report"));

      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 180, 50, 1, 100);
      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 185, 48, 2, 100);
      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 182, 52, 3, 100);

      const [min, max, avg, count] = await labTestRegistry.calculateThcStats(batchId);

      expect(min).to.equal(180);
      expect(max).to.equal(185);
      expect(avg).to.equal(182); // (180 + 185 + 182) / 3 = 182.33 -> 182
      expect(count).to.equal(3);
    });
  });

  describe("BatchCertificationRegistry", function () {
    let batchId: number;
    let geneticId: string;

    beforeEach(async function () {
      // Setup genetic and batch
      const tx = await geneticsRegistry.connect(breeder).registerGenetic("Cert Test", 1, "AR", ethers.ZeroHash);
      const receipt = await tx.wait();
      const event = receipt!.logs.find((log) => {
        try {
          return geneticsRegistry.interface.parseLog({ topics: log.topics as string[], data: log.data })?.name === "GeneticRegistered";
        } catch {
          return false;
        }
      });
      geneticId = geneticsRegistry.interface.parseLog({ topics: event!.topics as string[], data: event!.data })!.args[0];

      await geneticsRegistry.connect(regulator).approveGenetic(geneticId);
      await batchToken.connect(ong).createBatch(4, geneticId, ethers.ZeroHash, 500000, 0);
      batchId = 1;
    });

    it("should certify batch with consistent tests", async function () {
      const reportHash = ethers.keccak256(ethers.toUtf8Bytes("report"));

      // Add consistent tests (within 1% THC delta)
      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 200, 50, 1, 100);
      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 205, 48, 2, 100);

      await expect(certificationRegistry.connect(regulator).certifyBatch(batchId, "Consistent tests"))
        .to.emit(certificationRegistry, "BatchCertified");

      expect(await certificationRegistry.isCertified(batchId)).to.be.true;

      const cert = await certificationRegistry.getCertification(batchId);
      expect(cert.thcCertified).to.equal(202); // Average
    });

    it("should mark batch as inconsistent with large THC variance", async function () {
      const reportHash = ethers.keccak256(ethers.toUtf8Bytes("report"));

      // Add inconsistent tests (> 1% THC delta)
      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 150, 50, 1, 100);
      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 200, 48, 2, 100);

      await expect(certificationRegistry.connect(regulator).certifyBatch(batchId, "Too much variance"))
        .to.emit(certificationRegistry, "BatchMarkedInconsistent");

      const cert = await certificationRegistry.getCertification(batchId);
      expect(cert.status).to.equal(3); // Inconsistent
    });

    it("should require at least 2 tests", async function () {
      const reportHash = ethers.keccak256(ethers.toUtf8Bytes("report"));
      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 200, 50, 1, 100);

      await expect(
        certificationRegistry.connect(regulator).certifyBatch(batchId, "")
      ).to.be.revertedWith("BatchCertificationRegistry: need at least 2 tests");
    });
  });

  describe("PrescriptionRegistry", function () {
    let patientIdHash: string;

    beforeEach(async function () {
      // Create patient ID hash (simulating off-chain computation)
      patientIdHash = ethers.keccak256(ethers.toUtf8Bytes("patient-123-salt"));
    });

    it("should allow medical to issue prescription", async function () {
      const now = Math.floor(Date.now() / 1000);
      const validFrom = now;
      const validUntil = now + 365 * 24 * 60 * 60; // 1 year

      await expect(
        prescriptionRegistry.connect(medical).issuePrescription(
          patientIdHash,
          3, // CBD chemotype
          validFrom,
          validUntil
        )
      ).to.emit(prescriptionRegistry, "PrescriptionIssued");

      const rx = await prescriptionRegistry.getPrescription(patientIdHash);
      expect(rx.chemotypeAllowed).to.equal(3);
      expect(rx.active).to.be.true;
    });

    it("should check chemotype access correctly", async function () {
      const now = Math.floor(Date.now() / 1000);
      await prescriptionRegistry.connect(medical).issuePrescription(
        patientIdHash,
        2, // Mixed chemotype
        now,
        now + 365 * 24 * 60 * 60
      );

      expect(await prescriptionRegistry.canAccessChemotype(patientIdHash, 2)).to.be.true;
      expect(await prescriptionRegistry.canAccessChemotype(patientIdHash, 1)).to.be.false;
      expect(await prescriptionRegistry.canAccessChemotype(patientIdHash, 3)).to.be.false;
    });

    it("should allow medical to revoke prescription", async function () {
      const now = Math.floor(Date.now() / 1000);
      await prescriptionRegistry.connect(medical).issuePrescription(patientIdHash, 3, now, now + 365 * 24 * 60 * 60);

      await expect(prescriptionRegistry.connect(medical).revokePrescription(patientIdHash))
        .to.emit(prescriptionRegistry, "PrescriptionRevoked");

      expect(await prescriptionRegistry.canAccessChemotype(patientIdHash, 3)).to.be.false;
    });
  });

  describe("OngDispense", function () {
    let geneticId: string;
    let batchId: number;
    let patientIdHash: string;

    beforeEach(async function () {
      // Setup genetic
      const tx = await geneticsRegistry.connect(breeder).registerGenetic("Dispense Test", 3, "AR", ethers.ZeroHash);
      const receipt = await tx.wait();
      const event = receipt!.logs.find((log) => {
        try {
          return geneticsRegistry.interface.parseLog({ topics: log.topics as string[], data: log.data })?.name === "GeneticRegistered";
        } catch {
          return false;
        }
      });
      geneticId = geneticsRegistry.interface.parseLog({ topics: event!.topics as string[], data: event!.data })!.args[0];

      await geneticsRegistry.connect(regulator).approveGenetic(geneticId);

      // Create batch
      await batchToken.connect(ong).createBatch(11, geneticId, ethers.ZeroHash, 500000, 0);
      batchId = 1;

      // Add lab tests and certify
      const reportHash = ethers.keccak256(ethers.toUtf8Bytes("report"));
      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 50, 200, 1, 100);
      await labTestRegistry.connect(lab).registerTest(batchId, reportHash, 52, 198, 2, 100);
      await certificationRegistry.connect(regulator).certifyBatch(batchId, "");

      // Setup patient
      patientIdHash = ethers.keccak256(ethers.toUtf8Bytes("patient-456-salt"));
      const now = Math.floor(Date.now() / 1000);
      await prescriptionRegistry.connect(medical).issuePrescription(patientIdHash, 3, now, now + 365 * 24 * 60 * 60);
    });

    it("should allow dispensing to authorized patient", async function () {
      await expect(
        ongDispense.connect(ong).dispense(patientIdHash, batchId, 1000, ethers.ZeroHash)
      ).to.emit(ongDispense, "ProductDispensed");

      const dispensations = await ongDispense.getPatientDispensations(patientIdHash);
      expect(dispensations.length).to.equal(1);
    });

    it("should block dispensing wrong chemotype", async function () {
      // Patient has chemotype 3 prescription, but create a chemotype 1 batch
      const tx2 = await geneticsRegistry.connect(breeder).registerGenetic("THC Strain", 1, "AR", ethers.ZeroHash);
      const receipt2 = await tx2.wait();
      const event2 = receipt2!.logs.find((log) => {
        try {
          return geneticsRegistry.interface.parseLog({ topics: log.topics as string[], data: log.data })?.name === "GeneticRegistered";
        } catch {
          return false;
        }
      });
      const geneticId2 = geneticsRegistry.interface.parseLog({ topics: event2!.topics as string[], data: event2!.data })!.args[0];

      await geneticsRegistry.connect(regulator).approveGenetic(geneticId2);
      await batchToken.connect(ong).createBatch(11, geneticId2, ethers.ZeroHash, 100000, 0);
      const thcBatchId = 2;

      // Certify
      const reportHash = ethers.keccak256(ethers.toUtf8Bytes("report2"));
      await labTestRegistry.connect(lab).registerTest(thcBatchId, reportHash, 250, 10, 1, 100);
      await labTestRegistry.connect(lab).registerTest(thcBatchId, reportHash, 252, 12, 2, 100);
      await certificationRegistry.connect(regulator).certifyBatch(thcBatchId, "");

      // Try to dispense THC product to CBD patient
      await expect(
        ongDispense.connect(ong).dispense(patientIdHash, thcBatchId, 1000, ethers.ZeroHash)
      ).to.be.revertedWith("OngDispense: chemotype not authorized for patient");
    });

    it("should check dispensability correctly", async function () {
      const [canDispense, reason] = await ongDispense.checkDispensability(patientIdHash, batchId);
      expect(canDispense).to.be.true;
      expect(reason).to.equal("");
    });
  });

  describe("Full Traceability Flow", function () {
    it("should complete full seed-to-dispensation flow", async function () {
      // 1. Breeder registers genetic
      const geneticTx = await geneticsRegistry.connect(breeder).registerGenetic(
        "Full Flow Strain",
        2, // Mixed
        "AR",
        ethers.keccak256(ethers.toUtf8Bytes("inase"))
      );
      const geneticReceipt = await geneticTx.wait();
      const geneticEvent = geneticReceipt!.logs.find((log) => {
        try {
          return geneticsRegistry.interface.parseLog({ topics: log.topics as string[], data: log.data })?.name === "GeneticRegistered";
        } catch {
          return false;
        }
      });
      const geneticId = geneticsRegistry.interface.parseLog({
        topics: geneticEvent!.topics as string[],
        data: geneticEvent!.data,
      })!.args[0];

      // 2. Regulator approves genetic
      await geneticsRegistry.connect(regulator).approveGenetic(geneticId);
      expect(await geneticsRegistry.isApproved(geneticId)).to.be.true;

      // 3. Breeder creates seed batch
      await batchToken.connect(breeder).createBatch(0, geneticId, ethers.ZeroHash, 1000, 0);
      const seedBatchId = 1;

      // 4. ONG creates flower batch from seeds
      await batchToken.connect(ong).createBatch(4, geneticId, ethers.ZeroHash, 500000, seedBatchId);
      const flowerBatchId = 2;

      // 5. Lab tests the flower batch
      const reportHash = ethers.keccak256(ethers.toUtf8Bytes("full-report"));
      await labTestRegistry.connect(lab).registerTest(flowerBatchId, reportHash, 150, 150, 1, 100);
      await labTestRegistry.connect(lab).registerTest(flowerBatchId, reportHash, 155, 148, 2, 100);

      // 6. Regulator certifies the batch
      await certificationRegistry.connect(regulator).certifyBatch(flowerBatchId, "Approved for distribution");
      expect(await certificationRegistry.isCertified(flowerBatchId)).to.be.true;

      // 7. ONG creates medicinal product from flowers
      await batchToken.connect(ong).createBatch(11, geneticId, ethers.ZeroHash, 100000, flowerBatchId);
      const productBatchId = 3;

      // Certify product batch
      await labTestRegistry.connect(lab).registerTest(productBatchId, reportHash, 152, 149, 1, 100);
      await labTestRegistry.connect(lab).registerTest(productBatchId, reportHash, 154, 147, 2, 100);
      await certificationRegistry.connect(regulator).certifyBatch(productBatchId, "");

      // 8. Doctor issues prescription
      const patientIdHash = ethers.keccak256(ethers.toUtf8Bytes("patient-full-flow"));
      const now = Math.floor(Date.now() / 1000);
      await prescriptionRegistry.connect(medical).issuePrescription(
        patientIdHash,
        2, // Mixed chemotype (matches genetic)
        now,
        now + 180 * 24 * 60 * 60 // 6 months
      );

      // 9. Verify patient can access product
      const [canDispense] = await ongDispense.checkDispensability(patientIdHash, productBatchId);
      expect(canDispense).to.be.true;

      // 10. Dispense product to patient
      await ongDispense.connect(ong).dispense(patientIdHash, productBatchId, 5000, ethers.ZeroHash);

      // Verify dispensation recorded
      const dispensations = await ongDispense.getPatientDispensations(patientIdHash);
      expect(dispensations.length).to.equal(1);

      const dispensation = await ongDispense.getDispensation(dispensations[0]);
      expect(dispensation.chemotype).to.equal(2);
      expect(dispensation.amount).to.equal(5000);
    });
  });
});
