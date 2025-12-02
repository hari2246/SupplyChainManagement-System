// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title SupplyChain DApp Smart Contract (Enhanced - Option B)
 * @notice
 *  - Packed: manufacturer selects a shipper (ownership -> shipper)
 *  - Shipped: shipper may mark Shipped (no owner change)
 *  - InTransit: shipper selects a warehouse (ownership -> warehouse)
 *  - Received: non-owner-change state (allowed to be marked without strict warehouse-only restriction)
 *  - Delivered: warehouse selects a retailer (ownership -> retailer)
 *
 *  This contract keeps role lists (for frontend population) and ensures ownerHistory
 *  stays aligned with productHistory at every state change.
 */
contract SupplyChain {

    // -------------------- ROLES --------------------
    address public admin;

    mapping(address => bool) public manufacturers;
    mapping(address => bool) public shippers;
    mapping(address => bool) public warehouses;
    mapping(address => bool) public retailers;
    mapping(address => bool) public auditors;

    // Role lists (for frontend)
    address[] public shipperList;
    address[] public warehouseList;
    address[] public retailerList;

    constructor() {
        admin = msg.sender;
    }

    // -------------------- PRODUCTS --------------------
    enum ProductState {
        Created,   // 0
        Packed,    // 1
        Shipped,   // 2
        InTransit, // 3
        Received,  // 4
        Delivered, // 5
        Recalled   // 6
    }

    struct Product {
        uint256 id;
        string name;
        uint256 quantity;
        string metadata;
        address currentOwner;
        ProductState state;
        uint256 createdAt;
    }

    uint256 private nextProductId = 1;
    mapping(uint256 => Product) public products;

    // parallel histories: productHistory[id][i] corresponds to ownerHistory[id][i]
    mapping(uint256 => ProductState[]) private productHistory;
    mapping(uint256 => address[]) private ownerHistory;

    // -------------------- ROLE REQUESTS --------------------
    struct RoleRequest {
        address user;
        string requestedRole;
        bool approved;
    }

    mapping(address => RoleRequest) public roleRequests;
    RoleRequest[] public pendingRequests;

    // -------------------- EVENTS --------------------
    event ProductCreated(uint256 indexed id, address indexed creator);
    event OwnershipTransferred(uint256 indexed id, address indexed from, address indexed to);
    event ProductStateUpdated(uint256 indexed id, ProductState newState);

    event RoleRequested(string role, address indexed user);
    event RoleGranted(string role, address indexed user);
    event RoleRevoked(string role, address indexed user);

        // -------------------- MODIFIERS --------------------
    modifier onlyAdmin() {
        require(msg.sender == admin, "Admin only");
        _;
    }

    modifier onlyManufacturer() {
        require(manufacturers[msg.sender], "Manufacturer only");
        _;
    }

    modifier onlyRetailer() {
        require(retailers[msg.sender], "Retailer only");
        _;
    }

    // -------------------- INTERNAL UTIL --------------------
    function compare(string memory a, string memory b) internal pure returns (bool) {
        return keccak256(bytes(a)) == keccak256(bytes(b));
    }

    // add to list helper (prevents duplicates)
    function _addToUniqueList(address[] storage list, address addr) internal {
        if (addr == address(0)) return;
        for (uint256 i = 0; i < list.length; i++) {
            if (list[i] == addr) return; // already present
        }
        list.push(addr);
    }

    // -------------------- ROLE GETTERS --------------------
    function getUserRole(address user) public view returns (string memory) {
        if (user == admin) return "ADMIN";
        if (manufacturers[user]) return "MANUFACTURER";
        if (shippers[user]) return "SHIPPER";
        if (warehouses[user]) return "WAREHOUSE";
        if (retailers[user]) return "RETAILER";
        if (auditors[user]) return "AUDITOR";
        return "UNREGISTERED";
    }

    function requestRole(string memory role) external {
        require(bytes(role).length > 0, "Invalid");
        require(compare(getUserRole(msg.sender), "UNREGISTERED"), "Already has role");

        roleRequests[msg.sender] = RoleRequest(msg.sender, role, false);
        pendingRequests.push(RoleRequest(msg.sender, role, false));

        emit RoleRequested(role, msg.sender);
    }

    function getPendingRequests() external view onlyAdmin returns (RoleRequest[] memory) {
        return pendingRequests;
    }

    // -------------------- GRANT / REVOKE ROLE --------------------
    function grantRole(string memory role, address user) external onlyAdmin {
        require(user != address(0), "Invalid user");

        if (compare(role, "MANUFACTURER")) {
            manufacturers[user] = true;
        } else if (compare(role, "SHIPPER")) {
            shippers[user] = true;
            _addToUniqueList(shipperList, user);
        } else if (compare(role, "WAREHOUSE")) {
            warehouses[user] = true;
            _addToUniqueList(warehouseList, user);
        } else if (compare(role, "RETAILER")) {
            retailers[user] = true;
            _addToUniqueList(retailerList, user);
        } else if (compare(role, "AUDITOR")) {
            auditors[user] = true;
        } else {
            revert("Invalid role");
        }

        roleRequests[user].approved = true;

        // mark pendingRequests entries approved if present
        for (uint256 i = 0; i < pendingRequests.length; i++) {
            if (pendingRequests[i].user == user) {
                pendingRequests[i].approved = true;
            }
        }

        emit RoleGranted(role, user);
    }

    function revokeRole(string memory role, address user) external onlyAdmin {
        if (compare(role, "MANUFACTURER")) manufacturers[user] = false;
        else if (compare(role, "SHIPPER")) shippers[user] = false;
        else if (compare(role, "WAREHOUSE")) warehouses[user] = false;
        else if (compare(role, "RETAILER")) retailers[user] = false;
        else if (compare(role, "AUDITOR")) auditors[user] = false;
        else revert("Invalid role");

        emit RoleRevoked(role, user);
    }

    // -------------------- PRODUCT MANAGEMENT --------------------
    function createProduct(string memory name, uint256 qty, string memory metadata) external onlyManufacturer {
        uint256 id = nextProductId++;
        products[id] = Product({
            id: id,
            name: name,
            quantity: qty,
            metadata: metadata,
            currentOwner: msg.sender,
            state: ProductState.Created,
            createdAt: block.timestamp
        });

        productHistory[id].push(ProductState.Created);
        ownerHistory[id].push(msg.sender);

        emit ProductCreated(id, msg.sender);
    }

    // Legacy function (optional) - retailer-only transfer
    function transferOwnership(uint256 id, address newOwner) external onlyRetailer {
        require(products[id].id != 0, "Not exist");
        address oldOwner = products[id].currentOwner;
        products[id].currentOwner = newOwner;
        ownerHistory[id].push(newOwner);
        emit OwnershipTransferred(id, oldOwner, newOwner);
    }

    /**
     * updateProductState:
     *  - For states that DO NOT require selecting a next owner.
     *  - Per Option B: Received (4) can be marked without warehouse-only restriction.
     *  - States that require a next owner (Packed, InTransit, Delivered) are blocked here.
     */
    function updateProductState(uint256 id, ProductState newState) external {
        require(products[id].id != 0, "Not exist");

        // Role validation for allowed states (Received is intentionally open)
        if (newState == ProductState.Packed || newState == ProductState.Created) {
            require(manufacturers[msg.sender], "Manufacturer only");
        } else if (newState == ProductState.Shipped) {
            require(shippers[msg.sender], "Shipper only");
        } else if (newState == ProductState.Received) {
            // Option B: allow marking Received by anyone (no strict restriction)
        } else if (newState == ProductState.Recalled) {
            require(msg.sender == admin, "Admin only");
        } else if (newState == ProductState.InTransit || newState == ProductState.Delivered) {
            revert("This state requires selecting next owner");
        }

        // Block states that must use the atomic function
        require(
            newState != ProductState.Packed &&
            newState != ProductState.InTransit &&
            newState != ProductState.Delivered,
            "This state requires selecting next owner"
        );

        // Apply state
        products[id].state = newState;
        productHistory[id].push(newState);

        // owner remains same -> keep ownerHistory aligned
        ownerHistory[id].push(products[id].currentOwner);

        emit ProductStateUpdated(id, newState);
    }

    /**
     * updateStateAndTransfer:
     *  - Use for transitions that require choosing next owner.
     *  - Packed -> shipper (manufacturer calls)
     *  - InTransit -> warehouse (shipper calls)  <-- ownership transfers to warehouse here
     *  - Delivered -> retailer (warehouse calls)
     */
    function updateStateAndTransfer(uint256 id, ProductState newState, address newOwner) external {
        require(products[id].id != 0, "Not exist");

        // Role validation for who may call this transition
        if (newState == ProductState.Packed) {
            require(manufacturers[msg.sender], "Manufacturer only");
        } else if (newState == ProductState.InTransit) {
            require(shippers[msg.sender], "Shipper only");
        } else if (newState == ProductState.Delivered) {
            require(warehouses[msg.sender], "Warehouse only");
        } else {
            revert("This state must use updateProductState()");
        }

        // Validate newOwner correctness per newState
        if (newState == ProductState.Packed) {
            require(newOwner != address(0), "Next owner required");
            require(shippers[newOwner], "Next owner must be a shipper");
        } else if (newState == ProductState.InTransit) {
            require(newOwner != address(0), "Next owner required");
            require(warehouses[newOwner], "Next owner must be a warehouse");
        } else if (newState == ProductState.Delivered) {
            require(newOwner != address(0), "Next owner required");
            require(retailers[newOwner], "Next owner must be a retailer");
        }

        // Update state
        products[id].state = newState;
        productHistory[id].push(newState);

        // Transfer ownership to newOwner and keep ownerHistory aligned
        address previousOwner = products[id].currentOwner;
        products[id].currentOwner = newOwner;
        ownerHistory[id].push(newOwner);

        emit OwnershipTransferred(id, previousOwner, newOwner);
        emit ProductStateUpdated(id, newState);
    }

    // -------------------- GETTERS --------------------
    function getAllShippers() external view returns (address[] memory) {
        return shipperList;
    }

    function getAllWarehouses() external view returns (address[] memory) {
        return warehouseList;
    }

    function getAllRetailers() external view returns (address[] memory) {
        return retailerList;
    }

    function viewProduct(uint256 id) external view returns (Product memory) {
        require(products[id].id != 0, "Not exist");
        return products[id];
    }

    function viewProductHistory(uint256 id) external view returns (ProductState[] memory, address[] memory) {
        require(products[id].id != 0, "Not exist");
        return (productHistory[id], ownerHistory[id]);
    }

    function getNextProductId() external view returns (uint256) {
        return nextProductId;
    }

    // -------------------- CONTROLLED PRODUCTS --------------------
    function _userControlsProduct(address user, Product memory p) internal view returns (bool) {
        string memory role = getUserRole(user);

        // current owner always controls
        if (p.currentOwner == user) return true;

        // manufacturer control during Created/Packed
        if (compare(role, "MANUFACTURER") && (p.state == ProductState.Created || p.state == ProductState.Packed)) {
            return true;
        }

        // shipper control during Shipped/InTransit
        if (compare(role, "SHIPPER") && (p.state == ProductState.Shipped || p.state == ProductState.InTransit)) {
            return true;
        }

        // warehouse control during Received (option B)
        if (compare(role, "WAREHOUSE") && p.state == ProductState.Received) {
            return true;
        }

        // retailer control when they are owner (already covered by owner check) kept for clarity
        if (compare(role, "RETAILER") && p.currentOwner == user) {
            return true;
        }

        return false;
    }

    function getMyProducts(address user) external view returns (Product[] memory) {
        uint256 total = nextProductId;
        uint256 count = 0;

        for (uint256 i = 1; i < total; i++) {
            Product memory p = products[i];
            if (_userControlsProduct(user, p)) {
                count++;
            }
        }

        Product[] memory result = new Product[](count);
        uint256 index = 0;

        for (uint256 i = 1; i < total; i++) {
            Product memory p = products[i];
            if (_userControlsProduct(user, p)) {
                result[index] = p;
                index++;
            }
        }

        return result;
    }
}
