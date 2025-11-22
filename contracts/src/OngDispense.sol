// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./RoleRegistry.sol";
import "./BatchToken.sol";
import "./GeneticsRegistry.sol";
import "./PrescriptionRegistry.sol";
import "./BatchCertificationRegistry.sol";

/**
 * @title OngDispense
 * @notice Dispensation module for ONG medicinal cannabis distribution
 * @dev Enforces chemotype access control based on patient prescriptions
 *
 * WORKFLOW:
 * 1. ONG has BatchToken stock (ERC-1155 balances)
 * 2. Patient presents with patientIdHash
 * 3. System checks prescription chemotype vs product chemotype
 * 4. If match: dispense (transfer tokens or record dispensation)
 * 5. Emit event for audit trail
 */
contract OngDispense {
    // Reference to registries
    RoleRegistry public immutable roleRegistry;
    BatchToken public immutable batchToken;
    GeneticsRegistry public immutable geneticsRegistry;
    PrescriptionRegistry public immutable prescriptionRegistry;
    BatchCertificationRegistry public immutable certificationRegistry;

    // Dispensation record
    struct Dispensation {
        uint256 dispensationId;
        bytes32 patientIdHash;
        uint256 batchId;
        uint256 amount;
        uint8 chemotype;
        address dispensedBy;
        uint64 timestamp;
        bytes32 metadataHash;  // Optional: additional off-chain data reference
    }

    // Storage
    mapping(uint256 => Dispensation) public dispensations;
    mapping(bytes32 => uint256[]) public patientDispensations;  // patientIdHash => dispensationIds
    uint256 public nextDispensationId = 1;

    // Configuration
    bool public requireCertification = true;  // Require batch certification for dispensing

    // Events
    event ProductDispensed(
        uint256 indexed dispensationId,
        bytes32 indexed patientIdHash,
        uint256 indexed batchId,
        uint256 amount,
        uint8 chemotype,
        address dispensedBy
    );

    event DispensationFailed(
        bytes32 indexed patientIdHash,
        uint256 indexed batchId,
        string reason
    );

    event ConfigUpdated(bool requireCertification);

    // Modifiers
    modifier onlyOng() {
        require(
            roleRegistry.hasRole(roleRegistry.ONG_ROLE(), msg.sender),
            "OngDispense: caller is not ONG"
        );
        _;
    }

    modifier onlyAdmin() {
        require(
            roleRegistry.hasRole(roleRegistry.DEFAULT_ADMIN_ROLE(), msg.sender),
            "OngDispense: caller is not admin"
        );
        _;
    }

    constructor(
        address _roleRegistry,
        address _batchToken,
        address _geneticsRegistry,
        address _prescriptionRegistry,
        address _certificationRegistry
    ) {
        require(_roleRegistry != address(0), "OngDispense: zero address");
        require(_batchToken != address(0), "OngDispense: zero address");
        require(_geneticsRegistry != address(0), "OngDispense: zero address");
        require(_prescriptionRegistry != address(0), "OngDispense: zero address");
        require(_certificationRegistry != address(0), "OngDispense: zero address");

        roleRegistry = RoleRegistry(_roleRegistry);
        batchToken = BatchToken(_batchToken);
        geneticsRegistry = GeneticsRegistry(_geneticsRegistry);
        prescriptionRegistry = PrescriptionRegistry(_prescriptionRegistry);
        certificationRegistry = BatchCertificationRegistry(_certificationRegistry);
    }

    /**
     * @notice Dispense a product to a patient
     * @param _patientIdHash Hash of patient ID
     * @param _batchId Batch ID to dispense
     * @param _amount Amount to dispense
     * @param _metadataHash Optional metadata reference
     * @return dispensationId The dispensation record ID
     */
    function dispense(
        bytes32 _patientIdHash,
        uint256 _batchId,
        uint256 _amount,
        bytes32 _metadataHash
    ) external onlyOng returns (uint256 dispensationId) {
        require(_patientIdHash != bytes32(0), "OngDispense: invalid patient hash");
        require(_amount > 0, "OngDispense: zero amount");

        // Get batch info
        BatchToken.BatchInfo memory batch = batchToken.getBatch(_batchId);
        require(batch.exists, "OngDispense: batch does not exist");

        // Get chemotype from genetic
        uint8 batchChemotype = geneticsRegistry.getChemotype(batch.geneticId);

        // Verify prescription allows this chemotype
        bool canAccess = prescriptionRegistry.canAccessChemotype(_patientIdHash, batchChemotype);
        if (!canAccess) {
            emit DispensationFailed(_patientIdHash, _batchId, "Chemotype not authorized");
            revert("OngDispense: chemotype not authorized for patient");
        }

        // Verify batch is certified (if required)
        if (requireCertification) {
            bool isCertified = certificationRegistry.isCertified(_batchId);
            if (!isCertified) {
                emit DispensationFailed(_patientIdHash, _batchId, "Batch not certified");
                revert("OngDispense: batch not certified");
            }
        }

        // Verify ONG has sufficient balance
        uint256 balance = batchToken.balanceOf(msg.sender, _batchId);
        require(balance >= _amount, "OngDispense: insufficient balance");

        // Create dispensation record
        dispensationId = nextDispensationId++;

        dispensations[dispensationId] = Dispensation({
            dispensationId: dispensationId,
            patientIdHash: _patientIdHash,
            batchId: _batchId,
            amount: _amount,
            chemotype: batchChemotype,
            dispensedBy: msg.sender,
            timestamp: uint64(block.timestamp),
            metadataHash: _metadataHash
        });

        patientDispensations[_patientIdHash].push(dispensationId);

        // Note: In a real scenario, we might transfer tokens to a patient address
        // or burn them. For MVP, we just record the dispensation.
        // The actual token transfer can be handled separately based on business logic.

        emit ProductDispensed(
            dispensationId,
            _patientIdHash,
            _batchId,
            _amount,
            batchChemotype,
            msg.sender
        );
    }

    /**
     * @notice Check if a product can be dispensed to a patient (dry run)
     * @param _patientIdHash Hash of patient ID
     * @param _batchId Batch ID to check
     * @return canDispense True if dispensation would succeed
     * @return reason Reason if cannot dispense
     */
    function checkDispensability(
        bytes32 _patientIdHash,
        uint256 _batchId
    ) external view returns (bool canDispense, string memory reason) {
        // Check batch exists
        BatchToken.BatchInfo memory batch = batchToken.getBatch(_batchId);
        if (!batch.exists) {
            return (false, "Batch does not exist");
        }

        // Get chemotype
        uint8 batchChemotype = geneticsRegistry.getChemotype(batch.geneticId);

        // Check prescription
        bool canAccess = prescriptionRegistry.canAccessChemotype(_patientIdHash, batchChemotype);
        if (!canAccess) {
            return (false, "Chemotype not authorized for patient");
        }

        // Check certification
        if (requireCertification && !certificationRegistry.isCertified(_batchId)) {
            return (false, "Batch not certified");
        }

        return (true, "");
    }

    /**
     * @notice Get products available for a patient (filtered by chemotype)
     * @param _patientIdHash Hash of patient ID
     * @param _ongAddress Address of ONG with stock
     * @param _batchIds Array of batch IDs to check
     * @return availableBatches Array of batch IDs patient can access
     */
    function getAvailableProducts(
        bytes32 _patientIdHash,
        address _ongAddress,
        uint256[] calldata _batchIds
    ) external view returns (uint256[] memory availableBatches) {
        // Get patient's allowed chemotype
        PrescriptionRegistry.Prescription memory rx = prescriptionRegistry.getPrescription(_patientIdHash);

        if (!rx.active || block.timestamp < rx.validFrom || block.timestamp > rx.validUntil) {
            return new uint256[](0);
        }

        // Count matching batches
        uint256 count = 0;
        for (uint256 i = 0; i < _batchIds.length; i++) {
            if (_isBatchAvailable(_batchIds[i], rx.chemotypeAllowed, _ongAddress)) {
                count++;
            }
        }

        // Build result array
        availableBatches = new uint256[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < _batchIds.length; i++) {
            if (_isBatchAvailable(_batchIds[i], rx.chemotypeAllowed, _ongAddress)) {
                availableBatches[index] = _batchIds[i];
                index++;
            }
        }
    }

    /**
     * @notice Check if a batch is available for a specific chemotype
     */
    function _isBatchAvailable(
        uint256 _batchId,
        uint8 _chemotype,
        address _ongAddress
    ) internal view returns (bool) {
        // Check batch exists
        BatchToken.BatchInfo memory batch = batchToken.getBatch(_batchId);
        if (!batch.exists) return false;

        // Check ONG has balance
        if (batchToken.balanceOf(_ongAddress, _batchId) == 0) return false;

        // Check chemotype matches
        uint8 batchChemotype = geneticsRegistry.getChemotype(batch.geneticId);
        if (batchChemotype != _chemotype) return false;

        // Check certification if required
        if (requireCertification && !certificationRegistry.isCertified(_batchId)) {
            return false;
        }

        return true;
    }

    /**
     * @notice Get dispensation record
     * @param _dispensationId Dispensation ID
     * @return The Dispensation struct
     */
    function getDispensation(uint256 _dispensationId) external view returns (Dispensation memory) {
        return dispensations[_dispensationId];
    }

    /**
     * @notice Get all dispensations for a patient
     * @param _patientIdHash Hash of patient ID
     * @return Array of dispensation IDs
     */
    function getPatientDispensations(bytes32 _patientIdHash) external view returns (uint256[] memory) {
        return patientDispensations[_patientIdHash];
    }

    /**
     * @notice Update configuration
     * @param _requireCertification Whether to require batch certification
     */
    function updateConfig(bool _requireCertification) external onlyAdmin {
        requireCertification = _requireCertification;
        emit ConfigUpdated(_requireCertification);
    }
}
