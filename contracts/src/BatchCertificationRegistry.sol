// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./RoleRegistry.sol";
import "./LabTestRegistry.sol";

/**
 * @title BatchCertificationRegistry
 * @notice Certification system for cannabis batches based on chromatographic consistency
 * @dev Certifies batches up to 500g with 2-3 consistent lab tests
 */
contract BatchCertificationRegistry {
    // Reference to registries
    RoleRegistry public immutable roleRegistry;
    LabTestRegistry public immutable labTestRegistry;

    // Certification status
    enum CertStatus { None, Pending, Certified, Inconsistent }

    // Certification structure
    struct Certification {
        CertStatus status;
        uint16 thcCertified;    // Certified THC × 10 (average)
        uint16 cbdCertified;    // Certified CBD × 10 (average)
        uint8 testCount;
        uint64 timestamp;
        address certifiedBy;
        string notes;
    }

    // Configuration
    uint16 public maxThcDelta = 10;  // Maximum allowed THC difference × 10 (default 1.0%)
    uint256 public maxBatchWeight = 500;  // Maximum batch weight in grams

    // Storage
    mapping(uint256 => Certification) public certifications;
    uint256[] public certifiedBatchIds;

    // Events
    event BatchCertified(
        uint256 indexed batchId,
        uint16 thcCertified,
        uint16 cbdCertified,
        uint8 testCount,
        address indexed certifiedBy
    );

    event BatchMarkedInconsistent(
        uint256 indexed batchId,
        uint16 thcMin,
        uint16 thcMax,
        uint16 delta,
        address indexed markedBy
    );

    event ConfigUpdated(
        uint16 newMaxThcDelta,
        uint256 newMaxBatchWeight
    );

    // Modifiers
    modifier onlyRegulator() {
        require(
            roleRegistry.hasRole(roleRegistry.REGULATOR_ROLE(), msg.sender),
            "BatchCertificationRegistry: caller is not a regulator"
        );
        _;
    }

    modifier onlyAdmin() {
        require(
            roleRegistry.hasRole(roleRegistry.DEFAULT_ADMIN_ROLE(), msg.sender),
            "BatchCertificationRegistry: caller is not admin"
        );
        _;
    }

    constructor(address _roleRegistry, address _labTestRegistry) {
        require(_roleRegistry != address(0), "BatchCertificationRegistry: zero address");
        require(_labTestRegistry != address(0), "BatchCertificationRegistry: zero address");

        roleRegistry = RoleRegistry(_roleRegistry);
        labTestRegistry = LabTestRegistry(_labTestRegistry);
    }

    /**
     * @notice Certify a batch based on its lab tests
     * @param _batchId The batch ID to certify
     * @param _notes Optional notes from certifier
     */
    function certifyBatch(uint256 _batchId, string calldata _notes) external onlyRegulator {
        require(
            certifications[_batchId].status == CertStatus.None ||
            certifications[_batchId].status == CertStatus.Pending,
            "BatchCertificationRegistry: already processed"
        );

        // Get test count
        uint256 testCount = labTestRegistry.getTestCount(_batchId);
        require(testCount >= 2, "BatchCertificationRegistry: need at least 2 tests");
        require(testCount <= 3, "BatchCertificationRegistry: too many tests");

        // Calculate THC statistics
        (uint16 thcMin, uint16 thcMax, uint16 thcAvg, ) = labTestRegistry.calculateThcStats(_batchId);

        // Check consistency
        uint16 delta = thcMax - thcMin;

        if (delta <= maxThcDelta) {
            // Calculate CBD average
            uint16 cbdAvg = _calculateCbdAverage(_batchId);

            // Certify the batch
            certifications[_batchId] = Certification({
                status: CertStatus.Certified,
                thcCertified: thcAvg,
                cbdCertified: cbdAvg,
                testCount: uint8(testCount),
                timestamp: uint64(block.timestamp),
                certifiedBy: msg.sender,
                notes: _notes
            });

            certifiedBatchIds.push(_batchId);

            emit BatchCertified(_batchId, thcAvg, cbdAvg, uint8(testCount), msg.sender);
        } else {
            // Mark as inconsistent
            certifications[_batchId] = Certification({
                status: CertStatus.Inconsistent,
                thcCertified: 0,
                cbdCertified: 0,
                testCount: uint8(testCount),
                timestamp: uint64(block.timestamp),
                certifiedBy: msg.sender,
                notes: _notes
            });

            emit BatchMarkedInconsistent(_batchId, thcMin, thcMax, delta, msg.sender);
        }
    }

    /**
     * @notice Calculate CBD average for a batch
     * @param _batchId The batch ID
     * @return cbdAvg Average CBD × 10
     */
    function _calculateCbdAverage(uint256 _batchId) internal view returns (uint16) {
        LabTestRegistry.LabTest[] memory tests = labTestRegistry.getFullTestsForBatch(_batchId);

        if (tests.length == 0) return 0;

        uint256 sum = 0;
        for (uint256 i = 0; i < tests.length; i++) {
            sum += tests[i].cbdTotal;
        }

        return uint16(sum / tests.length);
    }

    /**
     * @notice Get certification for a batch
     * @param _batchId The batch ID
     * @return The Certification struct
     */
    function getCertification(uint256 _batchId) external view returns (Certification memory) {
        return certifications[_batchId];
    }

    /**
     * @notice Check if a batch is certified
     * @param _batchId The batch ID
     * @return bool True if certified
     */
    function isCertified(uint256 _batchId) external view returns (bool) {
        return certifications[_batchId].status == CertStatus.Certified;
    }

    /**
     * @notice Get certified THC for a batch
     * @param _batchId The batch ID
     * @return thc Certified THC × 10 (0 if not certified)
     */
    function getCertifiedThc(uint256 _batchId) external view returns (uint16) {
        if (certifications[_batchId].status != CertStatus.Certified) {
            return 0;
        }
        return certifications[_batchId].thcCertified;
    }

    /**
     * @notice Get all certified batch IDs
     * @return Array of certified batch IDs
     */
    function getAllCertifiedBatches() external view returns (uint256[] memory) {
        return certifiedBatchIds;
    }

    /**
     * @notice Update configuration parameters
     * @param _maxThcDelta New max THC delta × 10
     * @param _maxBatchWeight New max batch weight in grams
     */
    function updateConfig(uint16 _maxThcDelta, uint256 _maxBatchWeight) external onlyAdmin {
        maxThcDelta = _maxThcDelta;
        maxBatchWeight = _maxBatchWeight;
        emit ConfigUpdated(_maxThcDelta, _maxBatchWeight);
    }
}
