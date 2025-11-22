import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  console.log("Account balance:", (await ethers.provider.getBalance(deployer.address)).toString());

  // 1. Deploy RoleRegistry
  console.log("\n1. Deploying RoleRegistry...");
  const RoleRegistry = await ethers.getContractFactory("RoleRegistry");
  const roleRegistry = await RoleRegistry.deploy(deployer.address);
  await roleRegistry.waitForDeployment();
  const roleRegistryAddress = await roleRegistry.getAddress();
  console.log("   RoleRegistry deployed to:", roleRegistryAddress);

  // 2. Deploy GeneticsRegistry
  console.log("\n2. Deploying GeneticsRegistry...");
  const GeneticsRegistry = await ethers.getContractFactory("GeneticsRegistry");
  const geneticsRegistry = await GeneticsRegistry.deploy(roleRegistryAddress);
  await geneticsRegistry.waitForDeployment();
  const geneticsRegistryAddress = await geneticsRegistry.getAddress();
  console.log("   GeneticsRegistry deployed to:", geneticsRegistryAddress);

  // 3. Deploy BatchToken
  console.log("\n3. Deploying BatchToken...");
  const BatchToken = await ethers.getContractFactory("BatchToken");
  const batchToken = await BatchToken.deploy(
    roleRegistryAddress,
    geneticsRegistryAddress,
    "https://api.nodoweed.org/metadata/{id}.json"
  );
  await batchToken.waitForDeployment();
  const batchTokenAddress = await batchToken.getAddress();
  console.log("   BatchToken deployed to:", batchTokenAddress);

  // 4. Deploy LabTestRegistry
  console.log("\n4. Deploying LabTestRegistry...");
  const LabTestRegistry = await ethers.getContractFactory("LabTestRegistry");
  const labTestRegistry = await LabTestRegistry.deploy(roleRegistryAddress, batchTokenAddress);
  await labTestRegistry.waitForDeployment();
  const labTestRegistryAddress = await labTestRegistry.getAddress();
  console.log("   LabTestRegistry deployed to:", labTestRegistryAddress);

  // 5. Deploy BatchCertificationRegistry
  console.log("\n5. Deploying BatchCertificationRegistry...");
  const BatchCertificationRegistry = await ethers.getContractFactory("BatchCertificationRegistry");
  const certificationRegistry = await BatchCertificationRegistry.deploy(
    roleRegistryAddress,
    labTestRegistryAddress
  );
  await certificationRegistry.waitForDeployment();
  const certificationRegistryAddress = await certificationRegistry.getAddress();
  console.log("   BatchCertificationRegistry deployed to:", certificationRegistryAddress);

  // 6. Deploy PrescriptionRegistry
  console.log("\n6. Deploying PrescriptionRegistry...");
  const PrescriptionRegistry = await ethers.getContractFactory("PrescriptionRegistry");
  const prescriptionRegistry = await PrescriptionRegistry.deploy(roleRegistryAddress);
  await prescriptionRegistry.waitForDeployment();
  const prescriptionRegistryAddress = await prescriptionRegistry.getAddress();
  console.log("   PrescriptionRegistry deployed to:", prescriptionRegistryAddress);

  // 7. Deploy OngDispense
  console.log("\n7. Deploying OngDispense...");
  const OngDispense = await ethers.getContractFactory("OngDispense");
  const ongDispense = await OngDispense.deploy(
    roleRegistryAddress,
    batchTokenAddress,
    geneticsRegistryAddress,
    prescriptionRegistryAddress,
    certificationRegistryAddress
  );
  await ongDispense.waitForDeployment();
  const ongDispenseAddress = await ongDispense.getAddress();
  console.log("   OngDispense deployed to:", ongDispenseAddress);

  // Summary
  console.log("\n========================================");
  console.log("DEPLOYMENT COMPLETE");
  console.log("========================================");
  console.log("RoleRegistry:              ", roleRegistryAddress);
  console.log("GeneticsRegistry:          ", geneticsRegistryAddress);
  console.log("BatchToken:                ", batchTokenAddress);
  console.log("LabTestRegistry:           ", labTestRegistryAddress);
  console.log("BatchCertificationRegistry:", certificationRegistryAddress);
  console.log("PrescriptionRegistry:      ", prescriptionRegistryAddress);
  console.log("OngDispense:               ", ongDispenseAddress);
  console.log("========================================\n");

  // Output for .env file
  console.log("Add to your .env file:");
  console.log(`ROLE_REGISTRY_ADDRESS=${roleRegistryAddress}`);
  console.log(`GENETICS_REGISTRY_ADDRESS=${geneticsRegistryAddress}`);
  console.log(`BATCH_TOKEN_ADDRESS=${batchTokenAddress}`);
  console.log(`LAB_TEST_REGISTRY_ADDRESS=${labTestRegistryAddress}`);
  console.log(`CERTIFICATION_REGISTRY_ADDRESS=${certificationRegistryAddress}`);
  console.log(`PRESCRIPTION_REGISTRY_ADDRESS=${prescriptionRegistryAddress}`);
  console.log(`ONG_DISPENSE_ADDRESS=${ongDispenseAddress}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
