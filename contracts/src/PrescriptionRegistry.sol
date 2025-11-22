// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./RoleRegistry.sol";

/**
 * @title PrescriptionRegistry
 * @notice Registry for medical prescriptions with chemotype access control
 * @dev Stores prescriptions using hashed patient IDs for privacy
 *
 * PRIVACY DESIGN:
 * - patientIdHash = keccak256(patientUniqueId + localSalt) computed off-chain
 * - No personal data stored on-chain
 * - Prepared for future ZK integration (hooks for verifier contracts)
 */
contract PrescriptionRegistry {
    // Reference to role registry
    RoleRegistry public immutable roleRegistry;

    // Prescription structure
    struct Prescription {
        uint8 chemotypeAllowed;  // 1, 2, or 3
        uint64 validFrom;
        uint64 validUntil;
        bool active;
        address issuedBy;
        uint64 issuedAt;
        uint64 updatedAt;
    }

    // Storage
    mapping(bytes32 => Prescription) public prescriptions;
    bytes32[] public patientHashes;
    mapping(bytes32 => bool) private patientExists;

    // Statistics
    uint256 public totalPrescriptions;
    uint256 public activePrescriptions;

    // Future ZK integration hook (placeholder)
    address public zkVerifier;

    // Events
    event PrescriptionIssued(
        bytes32 indexed patientIdHash,
        uint8 chemotypeAllowed,
        uint64 validFrom,
        uint64 validUntil,
        address indexed issuedBy
    );

    event PrescriptionUpdated(
        bytes32 indexed patientIdHash,
        uint8 chemotypeAllowed,
        uint64 validUntil,
        address indexed updatedBy
    );

    event PrescriptionRevoked(
        bytes32 indexed patientIdHash,
        address indexed revokedBy
    );

    event ZkVerifierUpdated(address indexed oldVerifier, address indexed newVerifier);

    // Modifiers
    modifier onlyMedical() {
        require(
            roleRegistry.hasRole(roleRegistry.MEDICAL_ROLE(), msg.sender),
            "PrescriptionRegistry: caller is not medical"
        );
        _;
    }

    modifier onlyAdmin() {
        require(
            roleRegistry.hasRole(roleRegistry.DEFAULT_ADMIN_ROLE(), msg.sender),
            "PrescriptionRegistry: caller is not admin"
        );
        _;
    }

    constructor(address _roleRegistry) {
        require(_roleRegistry != address(0), "PrescriptionRegistry: zero address");
        roleRegistry = RoleRegistry(_roleRegistry);
    }

    /**
     * @notice Issue a new prescription
     * @param _patientIdHash Hash of patient ID (computed off-chain)
     * @param _chemotypeAllowed Chemotype the patient can access (1, 2, or 3)
     * @param _validFrom Start timestamp
     * @param _validUntil End timestamp
     */
    function issuePrescription(
        bytes32 _patientIdHash,
        uint8 _chemotypeAllowed,
        uint64 _validFrom,
        uint64 _validUntil
    ) external onlyMedical {
        require(_patientIdHash != bytes32(0), "PrescriptionRegistry: invalid hash");
        require(_chemotypeAllowed >= 1 && _chemotypeAllowed <= 3, "PrescriptionRegistry: invalid chemotype");
        require(_validUntil > _validFrom, "PrescriptionRegistry: invalid dates");
        require(_validUntil > block.timestamp, "PrescriptionRegistry: already expired");

        bool isNew = !patientExists[_patientIdHash];

        prescriptions[_patientIdHash] = Prescription({
            chemotypeAllowed: _chemotypeAllowed,
            validFrom: _validFrom,
            validUntil: _validUntil,
            active: true,
            issuedBy: msg.sender,
            issuedAt: uint64(block.timestamp),
            updatedAt: uint64(block.timestamp)
        });

        if (isNew) {
            patientHashes.push(_patientIdHash);
            patientExists[_patientIdHash] = true;
            totalPrescriptions++;
        }

        activePrescriptions++;

        emit PrescriptionIssued(_patientIdHash, _chemotypeAllowed, _validFrom, _validUntil, msg.sender);
    }

    /**
     * @notice Update an existing prescription
     * @param _patientIdHash Hash of patient ID
     * @param _chemotypeAllowed New chemotype allowed
     * @param _validUntil New expiration date
     */
    function updatePrescription(
        bytes32 _patientIdHash,
        uint8 _chemotypeAllowed,
        uint64 _validUntil
    ) external onlyMedical {
        require(patientExists[_patientIdHash], "PrescriptionRegistry: prescription not found");
        require(_chemotypeAllowed >= 1 && _chemotypeAllowed <= 3, "PrescriptionRegistry: invalid chemotype");
        require(_validUntil > block.timestamp, "PrescriptionRegistry: already expired");

        Prescription storage rx = prescriptions[_patientIdHash];
        rx.chemotypeAllowed = _chemotypeAllowed;
        rx.validUntil = _validUntil;
        rx.updatedAt = uint64(block.timestamp);

        if (!rx.active) {
            rx.active = true;
            activePrescriptions++;
        }

        emit PrescriptionUpdated(_patientIdHash, _chemotypeAllowed, _validUntil, msg.sender);
    }

    /**
     * @notice Revoke a prescription
     * @param _patientIdHash Hash of patient ID
     */
    function revokePrescription(bytes32 _patientIdHash) external onlyMedical {
        require(patientExists[_patientIdHash], "PrescriptionRegistry: prescription not found");
        require(prescriptions[_patientIdHash].active, "PrescriptionRegistry: already revoked");

        prescriptions[_patientIdHash].active = false;
        prescriptions[_patientIdHash].updatedAt = uint64(block.timestamp);
        activePrescriptions--;

        emit PrescriptionRevoked(_patientIdHash, msg.sender);
    }

    /**
     * @notice Check if a patient can access a specific chemotype
     * @param _patientIdHash Hash of patient ID
     * @param _chemotype Chemotype to check (1, 2, or 3)
     * @return bool True if access is allowed
     */
    function canAccessChemotype(bytes32 _patientIdHash, uint8 _chemotype) external view returns (bool) {
        // Future ZK integration point
        if (zkVerifier != address(0)) {
            // In future: call zkVerifier.verify(_patientIdHash, _chemotype)
            // For now, fall through to standard check
        }

        Prescription memory rx = prescriptions[_patientIdHash];

        // Check prescription exists and is active
        if (!rx.active) return false;

        // Check validity period
        if (block.timestamp < rx.validFrom || block.timestamp > rx.validUntil) return false;

        // Check chemotype match
        return rx.chemotypeAllowed == _chemotype;
    }

    /**
     * @notice Get prescription details (non-sensitive)
     * @param _patientIdHash Hash of patient ID
     * @return The Prescription struct
     */
    function getPrescription(bytes32 _patientIdHash) external view returns (Prescription memory) {
        return prescriptions[_patientIdHash];
    }

    /**
     * @notice Check if prescription is valid (active and not expired)
     * @param _patientIdHash Hash of patient ID
     * @return bool True if valid
     */
    function isValid(bytes32 _patientIdHash) external view returns (bool) {
        Prescription memory rx = prescriptions[_patientIdHash];
        return rx.active &&
               block.timestamp >= rx.validFrom &&
               block.timestamp <= rx.validUntil;
    }

    /**
     * @notice Set ZK verifier contract (for future integration)
     * @param _zkVerifier Address of ZK verifier contract
     */
    function setZkVerifier(address _zkVerifier) external onlyAdmin {
        address oldVerifier = zkVerifier;
        zkVerifier = _zkVerifier;
        emit ZkVerifierUpdated(oldVerifier, _zkVerifier);
    }

    /**
     * @notice Get total number of patients
     * @return count Number of registered patients
     */
    function getPatientCount() external view returns (uint256) {
        return patientHashes.length;
    }
}
