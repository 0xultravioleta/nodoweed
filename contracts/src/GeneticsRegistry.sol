// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./RoleRegistry.sol";

/**
 * @title GeneticsRegistry
 * @notice Registry for cannabis genetics with chemotype classification
 * @dev Tracks genetics from approved breeders with regulatory approval workflow
 */
contract GeneticsRegistry {
    // Reference to role registry
    RoleRegistry public immutable roleRegistry;

    // Genetic status enum
    enum GeneticStatus { Pending, Approved, Rejected }

    // Chemotype classification (1, 2, or 3)
    // Type 1: THC dominant (>0.5% THC, <0.5% CBD)
    // Type 2: Mixed THC/CBD
    // Type 3: CBD dominant (<0.5% THC, >0.5% CBD)

    struct Genetic {
        bytes32 geneticId;
        address breeder;
        GeneticStatus status;
        string countryCode;
        bytes32 inaseCertHash;  // Hash of INASE certificate stored on IPFS
        uint8 chemotype;        // 1, 2, or 3
        string name;
        uint64 createdAt;
        uint64 updatedAt;
        bool exists;
    }

    // Storage
    mapping(bytes32 => Genetic) public genetics;
    bytes32[] public geneticIds;

    // Counters
    uint256 public totalGenetics;
    uint256 public approvedGenetics;

    // Events
    event GeneticRegistered(
        bytes32 indexed geneticId,
        address indexed breeder,
        string name,
        uint8 chemotype,
        string countryCode
    );

    event GeneticStatusUpdated(
        bytes32 indexed geneticId,
        GeneticStatus oldStatus,
        GeneticStatus newStatus,
        address indexed updatedBy
    );

    // Modifiers
    modifier onlyBreeder() {
        require(
            roleRegistry.hasRole(roleRegistry.BREEDER_ROLE(), msg.sender),
            "GeneticsRegistry: caller is not a breeder"
        );
        _;
    }

    modifier onlyRegulator() {
        require(
            roleRegistry.hasRole(roleRegistry.REGULATOR_ROLE(), msg.sender),
            "GeneticsRegistry: caller is not a regulator"
        );
        _;
    }

    constructor(address _roleRegistry) {
        require(_roleRegistry != address(0), "GeneticsRegistry: zero address");
        roleRegistry = RoleRegistry(_roleRegistry);
    }

    /**
     * @notice Register a new genetic strain
     * @param _name Name of the genetic strain
     * @param _chemotype Chemotype classification (1, 2, or 3)
     * @param _countryCode Country code (e.g., "AR" for Argentina)
     * @param _inaseCertHash IPFS hash of INASE certificate
     * @return geneticId The unique identifier for the genetic
     */
    function registerGenetic(
        string calldata _name,
        uint8 _chemotype,
        string calldata _countryCode,
        bytes32 _inaseCertHash
    ) external onlyBreeder returns (bytes32 geneticId) {
        require(bytes(_name).length > 0, "GeneticsRegistry: empty name");
        require(_chemotype >= 1 && _chemotype <= 3, "GeneticsRegistry: invalid chemotype");
        require(bytes(_countryCode).length > 0, "GeneticsRegistry: empty country code");

        // Generate unique genetic ID
        geneticId = keccak256(abi.encodePacked(
            msg.sender,
            _name,
            block.timestamp,
            totalGenetics
        ));

        require(!genetics[geneticId].exists, "GeneticsRegistry: genetic already exists");

        genetics[geneticId] = Genetic({
            geneticId: geneticId,
            breeder: msg.sender,
            status: GeneticStatus.Pending,
            countryCode: _countryCode,
            inaseCertHash: _inaseCertHash,
            chemotype: _chemotype,
            name: _name,
            createdAt: uint64(block.timestamp),
            updatedAt: uint64(block.timestamp),
            exists: true
        });

        geneticIds.push(geneticId);
        totalGenetics++;

        emit GeneticRegistered(geneticId, msg.sender, _name, _chemotype, _countryCode);
    }

    /**
     * @notice Approve a genetic strain
     * @param _geneticId The genetic ID to approve
     */
    function approveGenetic(bytes32 _geneticId) external onlyRegulator {
        Genetic storage genetic = genetics[_geneticId];
        require(genetic.exists, "GeneticsRegistry: genetic does not exist");
        require(genetic.status == GeneticStatus.Pending, "GeneticsRegistry: not pending");

        GeneticStatus oldStatus = genetic.status;
        genetic.status = GeneticStatus.Approved;
        genetic.updatedAt = uint64(block.timestamp);
        approvedGenetics++;

        emit GeneticStatusUpdated(_geneticId, oldStatus, GeneticStatus.Approved, msg.sender);
    }

    /**
     * @notice Reject a genetic strain
     * @param _geneticId The genetic ID to reject
     */
    function rejectGenetic(bytes32 _geneticId) external onlyRegulator {
        Genetic storage genetic = genetics[_geneticId];
        require(genetic.exists, "GeneticsRegistry: genetic does not exist");
        require(genetic.status == GeneticStatus.Pending, "GeneticsRegistry: not pending");

        GeneticStatus oldStatus = genetic.status;
        genetic.status = GeneticStatus.Rejected;
        genetic.updatedAt = uint64(block.timestamp);

        emit GeneticStatusUpdated(_geneticId, oldStatus, GeneticStatus.Rejected, msg.sender);
    }

    /**
     * @notice Get the chemotype of a genetic
     * @param _geneticId The genetic ID
     * @return chemotype The chemotype (1, 2, or 3)
     */
    function getChemotype(bytes32 _geneticId) external view returns (uint8) {
        require(genetics[_geneticId].exists, "GeneticsRegistry: genetic does not exist");
        return genetics[_geneticId].chemotype;
    }

    /**
     * @notice Get full genetic information
     * @param _geneticId The genetic ID
     * @return The Genetic struct
     */
    function getGenetic(bytes32 _geneticId) external view returns (Genetic memory) {
        require(genetics[_geneticId].exists, "GeneticsRegistry: genetic does not exist");
        return genetics[_geneticId];
    }

    /**
     * @notice Check if a genetic is approved
     * @param _geneticId The genetic ID
     * @return bool True if approved
     */
    function isApproved(bytes32 _geneticId) external view returns (bool) {
        return genetics[_geneticId].exists &&
               genetics[_geneticId].status == GeneticStatus.Approved;
    }

    /**
     * @notice Get all genetic IDs
     * @return Array of genetic IDs
     */
    function getAllGeneticIds() external view returns (bytes32[] memory) {
        return geneticIds;
    }

    /**
     * @notice Get genetics by breeder
     * @param _breeder The breeder address
     * @return Array of genetic IDs belonging to the breeder
     */
    function getGeneticsByBreeder(address _breeder) external view returns (bytes32[] memory) {
        uint256 count = 0;
        for (uint256 i = 0; i < geneticIds.length; i++) {
            if (genetics[geneticIds[i]].breeder == _breeder) {
                count++;
            }
        }

        bytes32[] memory result = new bytes32[](count);
        uint256 index = 0;
        for (uint256 i = 0; i < geneticIds.length; i++) {
            if (genetics[geneticIds[i]].breeder == _breeder) {
                result[index] = geneticIds[i];
                index++;
            }
        }
        return result;
    }
}
