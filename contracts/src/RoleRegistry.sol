// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/AccessControl.sol";

/**
 * @title RoleRegistry
 * @notice Central role management for the cannabis traceability system
 * @dev Based on OpenZeppelin AccessControl with custom role definitions
 */
contract RoleRegistry is AccessControl {
    // Role definitions
    bytes32 public constant BREEDER_ROLE = keccak256("BREEDER_ROLE");
    bytes32 public constant GROWER_ROLE = keccak256("GROWER_ROLE");
    bytes32 public constant ONG_ROLE = keccak256("ONG_ROLE");
    bytes32 public constant LAB_ROLE = keccak256("LAB_ROLE");
    bytes32 public constant REGULATOR_ROLE = keccak256("REGULATOR_ROLE");
    bytes32 public constant MEDICAL_ROLE = keccak256("MEDICAL_ROLE");
    bytes32 public constant INDUSTRIAL_ROLE = keccak256("INDUSTRIAL_ROLE");

    // Events
    event RoleAssigned(bytes32 indexed role, address indexed account, address indexed assignedBy);
    event RoleRevoked(bytes32 indexed role, address indexed account, address indexed revokedBy);

    constructor(address defaultAdmin) {
        _grantRole(DEFAULT_ADMIN_ROLE, defaultAdmin);
        _grantRole(REGULATOR_ROLE, defaultAdmin);
    }

    /**
     * @notice Assigns a role to an account
     * @param role The role to assign
     * @param account The account to receive the role
     */
    function assignRole(bytes32 role, address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(account != address(0), "RoleRegistry: zero address");
        require(!hasRole(role, account), "RoleRegistry: role already assigned");

        _grantRole(role, account);
        emit RoleAssigned(role, account, msg.sender);
    }

    /**
     * @notice Removes a role from an account
     * @param role The role to remove
     * @param account The account to remove the role from
     */
    function removeRole(bytes32 role, address account) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(hasRole(role, account), "RoleRegistry: role not assigned");

        _revokeRole(role, account);
        emit RoleRevoked(role, account, msg.sender);
    }

    /**
     * @notice Batch assign roles to multiple accounts
     * @param role The role to assign
     * @param accounts Array of accounts to receive the role
     */
    function batchAssignRole(bytes32 role, address[] calldata accounts) external onlyRole(DEFAULT_ADMIN_ROLE) {
        for (uint256 i = 0; i < accounts.length; i++) {
            if (accounts[i] != address(0) && !hasRole(role, accounts[i])) {
                _grantRole(role, accounts[i]);
                emit RoleAssigned(role, accounts[i], msg.sender);
            }
        }
    }

    /**
     * @notice Check if an account has any of the specified roles
     * @param account The account to check
     * @param roles Array of roles to check against
     * @return bool True if account has at least one of the roles
     */
    function hasAnyRole(address account, bytes32[] calldata roles) external view returns (bool) {
        for (uint256 i = 0; i < roles.length; i++) {
            if (hasRole(roles[i], account)) {
                return true;
            }
        }
        return false;
    }

    /**
     * @notice Get all standard role identifiers
     * @return Array of role bytes32 identifiers
     */
    function getAllRoles() external pure returns (bytes32[] memory) {
        bytes32[] memory roles = new bytes32[](7);
        roles[0] = BREEDER_ROLE;
        roles[1] = GROWER_ROLE;
        roles[2] = ONG_ROLE;
        roles[3] = LAB_ROLE;
        roles[4] = REGULATOR_ROLE;
        roles[5] = MEDICAL_ROLE;
        roles[6] = INDUSTRIAL_ROLE;
        return roles;
    }
}
