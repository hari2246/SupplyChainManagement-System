// abi.js
const contractABI = [
  {
    "inputs": [],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "uint256", "name": "id", "type": "uint256" },
      { "indexed": true, "internalType": "address", "name": "creator", "type": "address" }
    ],
    "name": "ProductCreated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "uint256", "name": "id", "type": "uint256" },
      { "indexed": true, "internalType": "address", "name": "from", "type": "address" },
      { "indexed": true, "internalType": "address", "name": "to", "type": "address" }
    ],
    "name": "OwnershipTransferred",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "uint256", "name": "id", "type": "uint256" },
      { "indexed": false, "internalType": "enum SupplyChain.ProductState", "name": "newState", "type": "uint8" }
    ],
    "name": "ProductStateUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": false, "internalType": "string", "name": "role", "type": "string" },
      { "indexed": true, "internalType": "address", "name": "user", "type": "address" }
    ],
    "name": "RoleRequested",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": false, "internalType": "string", "name": "role", "type": "string" },
      { "indexed": true, "internalType": "address", "name": "user", "type": "address" }
    ],
    "name": "RoleGranted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": false, "internalType": "string", "name": "role", "type": "string" },
      { "indexed": true, "internalType": "address", "name": "user", "type": "address" }
    ],
    "name": "RoleRevoked",
    "type": "event"
  },

  /* ----------- FUNCTIONS ----------- */

  {
    "inputs": [],
    "name": "admin",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  },

  /* ---- Role Lists ---- */
  {
    "inputs": [],
    "name": "getAllShippers",
    "outputs": [{ "internalType": "address[]", "name": "", "type": "address[]" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getAllWarehouses",
    "outputs": [{ "internalType": "address[]", "name": "", "type": "address[]" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "getAllRetailers",
    "outputs": [{ "internalType": "address[]", "name": "", "type": "address[]" }],
    "stateMutability": "view",
    "type": "function"
  },

  /* ---- Create Product ---- */
  {
    "inputs": [
      { "internalType": "string", "name": "name", "type": "string" },
      { "internalType": "uint256", "name": "qty", "type": "uint256" },
      { "internalType": "string", "name": "metadata", "type": "string" }
    ],
    "name": "createProduct",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },

  /* ---- Transfer Ownership (Legacy Retailer) ---- */
  {
    "inputs": [
      { "internalType": "uint256", "name": "id", "type": "uint256" },
      { "internalType": "address", "name": "newOwner", "type": "address" }
    ],
    "name": "transferOwnership",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },

  /* ---- updateProductState (non-owner-change) ---- */
  {
    "inputs": [
      { "internalType": "uint256", "name": "id", "type": "uint256" },
      { "internalType": "enum SupplyChain.ProductState", "name": "newState", "type": "uint8" }
    ],
    "name": "updateProductState",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },

  /* ---- updateStateAndTransfer (Packed, InTransit, Delivered) ---- */
  {
    "inputs": [
      { "internalType": "uint256", "name": "id", "type": "uint256" },
      { "internalType": "enum SupplyChain.ProductState", "name": "newState", "type": "uint8" },
      { "internalType": "address", "name": "newOwner", "type": "address" }
    ],
    "name": "updateStateAndTransfer",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },

  /* ---- View Product ---- */
  {
    "inputs": [{ "internalType": "uint256", "name": "id", "type": "uint256" }],
    "name": "viewProduct",
    "outputs": [
      {
        "components": [
          { "internalType": "uint256", "name": "id", "type": "uint256" },
          { "internalType": "string", "name": "name", "type": "string" },
          { "internalType": "uint256", "name": "quantity", "type": "uint256" },
          { "internalType": "string", "name": "metadata", "type": "string" },
          { "internalType": "address", "name": "currentOwner", "type": "address" },
          { "internalType": "enum SupplyChain.ProductState", "name": "state", "type": "uint8" },
          { "internalType": "uint256", "name": "createdAt", "type": "uint256" }
        ],
        "internalType": "struct SupplyChain.Product",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },

  /* ---- View Product History ---- */
  {
    "inputs": [{ "internalType": "uint256", "name": "id", "type": "uint256" }],
    "name": "viewProductHistory",
    "outputs": [
      { "internalType": "enum SupplyChain.ProductState[]", "name": "", "type": "uint8[]" },
      { "internalType": "address[]", "name": "", "type": "address[]" }
    ],
    "stateMutability": "view",
    "type": "function"
  },

  /* ---- Get Next Product ID ---- */
  {
    "inputs": [],
    "name": "getNextProductId",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },

  /* ---- Role Request System ---- */
  {
    "inputs": [{ "internalType": "string", "name": "role", "type": "string" }],
    "name": "requestRole",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },

  {
    "inputs": [
      { "internalType": "string", "name": "role", "type": "string" },
      { "internalType": "address", "name": "user", "type": "address" }
    ],
    "name": "grantRole",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },

  {
    "inputs": [
      { "internalType": "string", "name": "role", "type": "string" },
      { "internalType": "address", "name": "user", "type": "address" }
    ],
    "name": "revokeRole",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },

  /* ---- Get User Role ---- */
  {
    "inputs": [{ "internalType": "address", "name": "user", "type": "address" }],
    "name": "getUserRole",
    "outputs": [{ "internalType": "string", "name": "", "type": "string" }],
    "stateMutability": "view",
    "type": "function"
  },

  /* ---- Get My Products ---- */
  {
    "inputs": [{ "internalType": "address", "name": "user", "type": "address" }],
    "name": "getMyProducts",
    "outputs": [
      {
        "components": [
          { "internalType": "uint256", "name": "id", "type": "uint256" },
          { "internalType": "string", "name": "name", "type": "string" },
          { "internalType": "uint256", "name": "quantity", "type": "uint256" },
          { "internalType": "string", "name": "metadata", "type": "string" },
          { "internalType": "address", "name": "currentOwner", "type": "address" },
          { "internalType": "enum SupplyChain.ProductState", "name": "state", "type": "uint8" },
          { "internalType": "uint256", "name": "createdAt", "type": "uint256" }
        ],
        "internalType": "struct SupplyChain.Product[]",
        "name": "",
        "type": "tuple[]"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },

  {
  "inputs": [],
  "name": "getPendingRequests",
  "outputs": [
    {
      "components": [
        { "internalType": "address", "name": "user", "type": "address" },
        { "internalType": "string", "name": "requestedRole", "type": "string" },
        { "internalType": "bool", "name": "approved", "type": "bool" }
      ],
      "internalType": "struct SupplyChain.RoleRequest[]",
      "name": "",
      "type": "tuple[]"
    }
  ],
  "stateMutability": "view",
  "type": "function"
}

];

