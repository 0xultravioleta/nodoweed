// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import "@openzeppelin/contracts/token/ERC1155/extensions/ERC1155Supply.sol";
import "./RoleRegistry.sol";
import "./GeneticsRegistry.sol";

/**
 * @title BatchToken
 * @notice ERC-1155 token representing cannabis batches through the supply chain
 * @dev Each token ID represents a unique batch with associated metadata
 */
contract BatchToken is ERC1155, ERC1155Supply {
    // Reference to registries
    RoleRegistry public immutable roleRegistry;
    GeneticsRegistry public immutable geneticsRegistry;

    // Batch types enum
    enum BatchType {
        Seed,               // 0 - Seeds from breeder
        Clone,              // 1 - Clones/cuttings
        Crop,               // 2 - Growing plants
        Harvest,            // 3 - Harvested material
        Inflorescence,      // 4 - Dried flowers
        ExtractVHO,         // 5 - Vegetable Hash Oil
        ExtractRCO,         // 6 - Rick Simpson Oil / RSO
        ExtractResin,       // 7 - Resin extract
        CrudeOil,           // 8 - Crude cannabis oil
        Distillate,         // 9 - Distillate
        Isolate,            // 10 - CBD/THC isolate
        ProductMedicinal,   // 11 - Final medicinal product
        ProductIndustrial   // 12 - Industrial product (fiber, etc.)
    }

    // Batch information
    struct BatchInfo {
        BatchType batchType;
        bytes32 geneticId;      // Link to GeneticsRegistry
        bytes32 metadataHash;   // IPFS hash with detailed metadata
        address creator;
        uint64 createdAt;
        uint256 parentBatchId;  // For derived batches (0 if original)
        bool exists;
    }

    // Storage
    mapping(uint256 => BatchInfo) public batches;
    uint256 public nextBatchId = 1;

    // Batch IDs by genetic
    mapping(bytes32 => uint256[]) public batchesByGenetic;

    // Events
    event BatchCreated(
        uint256 indexed batchId,
        BatchType batchType,
        bytes32 indexed geneticId,
        address indexed creator,
        uint256 amount,
        uint256 parentBatchId
    );

    event BatchTransferred(
        uint256 indexed batchId,
        address indexed from,
        address indexed to,
        uint256 amount
    );

    event BatchMetadataUpdated(
        uint256 indexed batchId,
        bytes32 oldHash,
        bytes32 newHash
    );

    // Modifiers
    modifier onlyAuthorizedCreator(BatchType batchType) {
        require(_isAuthorizedForBatchType(msg.sender, batchType), "BatchToken: not authorized");
        _;
    }

    constructor(
        address _roleRegistry,
        address _geneticsRegistry,
        string memory _uri
    ) ERC1155(_uri) {
        require(_roleRegistry != address(0), "BatchToken: zero address");
        require(_geneticsRegistry != address(0), "BatchToken: zero address");

        roleRegistry = RoleRegistry(_roleRegistry);
        geneticsRegistry = GeneticsRegistry(_geneticsRegistry);
    }

    /**
     * @notice Create a new batch
     * @param _batchType Type of the batch
     * @param _geneticId Associated genetic ID
     * @param _metadataHash IPFS hash of batch metadata
     * @param _amount Amount in smallest units (e.g., milligrams for weight)
     * @param _parentBatchId Parent batch ID (0 for original batches)
     * @return batchId The new batch ID
     */
    function createBatch(
        BatchType _batchType,
        bytes32 _geneticId,
        bytes32 _metadataHash,
        uint256 _amount,
        uint256 _parentBatchId
    ) external onlyAuthorizedCreator(_batchType) returns (uint256 batchId) {
        require(_amount > 0, "BatchToken: zero amount");
        require(geneticsRegistry.isApproved(_geneticId), "BatchToken: genetic not approved");

        // If parent batch exists, verify it belongs to the same genetic
        if (_parentBatchId > 0) {
            require(batches[_parentBatchId].exists, "BatchToken: parent batch does not exist");
            require(
                batches[_parentBatchId].geneticId == _geneticId,
                "BatchToken: genetic mismatch with parent"
            );
        }

        batchId = nextBatchId++;

        batches[batchId] = BatchInfo({
            batchType: _batchType,
            geneticId: _geneticId,
            metadataHash: _metadataHash,
            creator: msg.sender,
            createdAt: uint64(block.timestamp),
            parentBatchId: _parentBatchId,
            exists: true
        });

        batchesByGenetic[_geneticId].push(batchId);

        _mint(msg.sender, batchId, _amount, "");

        emit BatchCreated(batchId, _batchType, _geneticId, msg.sender, _amount, _parentBatchId);
    }

    /**
     * @notice Update batch metadata
     * @param _batchId The batch ID
     * @param _newMetadataHash New IPFS hash
     */
    function updateBatchMetadata(uint256 _batchId, bytes32 _newMetadataHash) external {
        require(batches[_batchId].exists, "BatchToken: batch does not exist");
        require(batches[_batchId].creator == msg.sender, "BatchToken: not batch creator");

        bytes32 oldHash = batches[_batchId].metadataHash;
        batches[_batchId].metadataHash = _newMetadataHash;

        emit BatchMetadataUpdated(_batchId, oldHash, _newMetadataHash);
    }

    /**
     * @notice Get batch information
     * @param _batchId The batch ID
     * @return The BatchInfo struct
     */
    function getBatch(uint256 _batchId) external view returns (BatchInfo memory) {
        require(batches[_batchId].exists, "BatchToken: batch does not exist");
        return batches[_batchId];
    }

    /**
     * @notice Get the chemotype of a batch through its genetic
     * @param _batchId The batch ID
     * @return chemotype The chemotype (1, 2, or 3)
     */
    function getBatchChemotype(uint256 _batchId) external view returns (uint8) {
        require(batches[_batchId].exists, "BatchToken: batch does not exist");
        return geneticsRegistry.getChemotype(batches[_batchId].geneticId);
    }

    /**
     * @notice Get all batch IDs for a genetic
     * @param _geneticId The genetic ID
     * @return Array of batch IDs
     */
    function getBatchesByGenetic(bytes32 _geneticId) external view returns (uint256[] memory) {
        return batchesByGenetic[_geneticId];
    }

    /**
     * @notice Check if address is authorized for a batch type
     * @param _account Address to check
     * @param _batchType Type of batch
     * @return bool True if authorized
     */
    function _isAuthorizedForBatchType(address _account, BatchType _batchType) internal view returns (bool) {
        // Breeders can create seeds and clones
        if (_batchType == BatchType.Seed || _batchType == BatchType.Clone) {
            return roleRegistry.hasRole(roleRegistry.BREEDER_ROLE(), _account);
        }

        // Growers can create crops and harvests
        if (_batchType == BatchType.Crop || _batchType == BatchType.Harvest) {
            return roleRegistry.hasRole(roleRegistry.GROWER_ROLE(), _account) ||
                   roleRegistry.hasRole(roleRegistry.ONG_ROLE(), _account);
        }

        // ONG can create all medicinal products
        if (_batchType == BatchType.Inflorescence ||
            _batchType == BatchType.ExtractVHO ||
            _batchType == BatchType.ExtractRCO ||
            _batchType == BatchType.ExtractResin ||
            _batchType == BatchType.CrudeOil ||
            _batchType == BatchType.Distillate ||
            _batchType == BatchType.Isolate ||
            _batchType == BatchType.ProductMedicinal) {
            return roleRegistry.hasRole(roleRegistry.ONG_ROLE(), _account);
        }

        // Industrial products
        if (_batchType == BatchType.ProductIndustrial) {
            return roleRegistry.hasRole(roleRegistry.INDUSTRIAL_ROLE(), _account);
        }

        return false;
    }

    // Override required by Solidity for ERC1155Supply
    function _update(address from, address to, uint256[] memory ids, uint256[] memory values)
        internal
        override(ERC1155, ERC1155Supply)
    {
        super._update(from, to, ids, values);

        // Emit transfer events for tracking
        for (uint256 i = 0; i < ids.length; i++) {
            if (from != address(0) && to != address(0)) {
                emit BatchTransferred(ids[i], from, to, values[i]);
            }
        }
    }
}
