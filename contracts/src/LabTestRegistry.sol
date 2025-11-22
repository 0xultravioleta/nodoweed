// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./RoleRegistry.sol";
import "./BatchToken.sol";

/**
 * @title LabTestRegistry
 * @notice Registry for chromatographic lab tests on cannabis batches
 * @dev Stores multiple test results per batch for certification purposes
 */
contract LabTestRegistry {
    // Reference to registries
    RoleRegistry public immutable roleRegistry;
    BatchToken public immutable batchToken;

    // Lab test structure
    struct LabTest {
        uint256 testId;
        uint256 batchId;
        address lab;
        uint64 timestamp;
        bytes32 reportHash;     // IPFS hash of full lab report
        uint16 thcTotal;        // THC × 10 (e.g., 250 = 25.0%)
        uint16 cbdTotal;        // CBD × 10
        uint8 sampleIndex;      // 1, 2, or 3 (sample number)
        uint16 sampleWeight;    // Sample weight in grams × 100
        bool exists;
    }

    // Storage
    mapping(uint256 => LabTest) public tests;
    mapping(uint256 => uint256[]) public batchTests;  // batchId => testIds
    uint256 public nextTestId = 1;

    // Events
    event LabTestRegistered(
        uint256 indexed testId,
        uint256 indexed batchId,
        address indexed lab,
        uint16 thcTotal,
        uint16 cbdTotal,
        uint8 sampleIndex
    );

    // Modifiers
    modifier onlyLab() {
        require(
            roleRegistry.hasRole(roleRegistry.LAB_ROLE(), msg.sender),
            "LabTestRegistry: caller is not a lab"
        );
        _;
    }

    constructor(address _roleRegistry, address _batchToken) {
        require(_roleRegistry != address(0), "LabTestRegistry: zero address");
        require(_batchToken != address(0), "LabTestRegistry: zero address");

        roleRegistry = RoleRegistry(_roleRegistry);
        batchToken = BatchToken(_batchToken);
    }

    /**
     * @notice Register a new lab test for a batch
     * @param _batchId The batch ID being tested
     * @param _reportHash IPFS hash of the full lab report
     * @param _thcTotal Total THC × 10 (e.g., 250 = 25.0%)
     * @param _cbdTotal Total CBD × 10
     * @param _sampleIndex Sample number (1, 2, or 3)
     * @param _sampleWeight Sample weight in grams × 100
     * @return testId The new test ID
     */
    function registerTest(
        uint256 _batchId,
        bytes32 _reportHash,
        uint16 _thcTotal,
        uint16 _cbdTotal,
        uint8 _sampleIndex,
        uint16 _sampleWeight
    ) external onlyLab returns (uint256 testId) {
        // Verify batch exists
        BatchToken.BatchInfo memory batch = batchToken.getBatch(_batchId);
        require(batch.exists, "LabTestRegistry: batch does not exist");

        // Validate sample index (1-3)
        require(_sampleIndex >= 1 && _sampleIndex <= 3, "LabTestRegistry: invalid sample index");

        // Check no duplicate sample index for same batch
        uint256[] memory existingTests = batchTests[_batchId];
        for (uint256 i = 0; i < existingTests.length; i++) {
            require(
                tests[existingTests[i]].sampleIndex != _sampleIndex,
                "LabTestRegistry: sample index already exists"
            );
        }

        // Max 3 tests per batch
        require(existingTests.length < 3, "LabTestRegistry: max tests reached");

        testId = nextTestId++;

        tests[testId] = LabTest({
            testId: testId,
            batchId: _batchId,
            lab: msg.sender,
            timestamp: uint64(block.timestamp),
            reportHash: _reportHash,
            thcTotal: _thcTotal,
            cbdTotal: _cbdTotal,
            sampleIndex: _sampleIndex,
            sampleWeight: _sampleWeight,
            exists: true
        });

        batchTests[_batchId].push(testId);

        emit LabTestRegistered(testId, _batchId, msg.sender, _thcTotal, _cbdTotal, _sampleIndex);
    }

    /**
     * @notice Get a specific lab test
     * @param _testId The test ID
     * @return The LabTest struct
     */
    function getTest(uint256 _testId) external view returns (LabTest memory) {
        require(tests[_testId].exists, "LabTestRegistry: test does not exist");
        return tests[_testId];
    }

    /**
     * @notice Get all test IDs for a batch
     * @param _batchId The batch ID
     * @return Array of test IDs
     */
    function getTestsForBatch(uint256 _batchId) external view returns (uint256[] memory) {
        return batchTests[_batchId];
    }

    /**
     * @notice Get all tests for a batch with full data
     * @param _batchId The batch ID
     * @return Array of LabTest structs
     */
    function getFullTestsForBatch(uint256 _batchId) external view returns (LabTest[] memory) {
        uint256[] memory testIds = batchTests[_batchId];
        LabTest[] memory result = new LabTest[](testIds.length);

        for (uint256 i = 0; i < testIds.length; i++) {
            result[i] = tests[testIds[i]];
        }

        return result;
    }

    /**
     * @notice Get the number of tests for a batch
     * @param _batchId The batch ID
     * @return Number of tests
     */
    function getTestCount(uint256 _batchId) external view returns (uint256) {
        return batchTests[_batchId].length;
    }

    /**
     * @notice Calculate THC statistics for a batch
     * @param _batchId The batch ID
     * @return min Minimum THC value
     * @return max Maximum THC value
     * @return avg Average THC value
     * @return count Number of tests
     */
    function calculateThcStats(uint256 _batchId) external view returns (
        uint16 min,
        uint16 max,
        uint16 avg,
        uint256 count
    ) {
        uint256[] memory testIds = batchTests[_batchId];
        count = testIds.length;

        if (count == 0) {
            return (0, 0, 0, 0);
        }

        min = type(uint16).max;
        max = 0;
        uint256 sum = 0;

        for (uint256 i = 0; i < count; i++) {
            uint16 thc = tests[testIds[i]].thcTotal;
            if (thc < min) min = thc;
            if (thc > max) max = thc;
            sum += thc;
        }

        avg = uint16(sum / count);
    }
}
