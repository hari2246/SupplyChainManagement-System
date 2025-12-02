// app.js - requires abi.js to be loaded first (contractABI variable expected)
const { ethers } = window;

// Contract address (update if needed)
const contractAddress = "0xb8e5E7132044eE61b0DcA4C5D588876bE99AE53C";

let provider, signer, contract;

/* 1. CONNECT WALLET */
async function connectWallet() {
  if (!window.ethereum) {
    alert("MetaMask not installed!");
    return false;
  }

  try {
    provider = new ethers.providers.Web3Provider(window.ethereum);
    await provider.send("eth_requestAccounts", []);
    signer = provider.getSigner();

    if (typeof contractABI === "undefined") {
      alert("ABI not loaded");
      return false;
    }

    contract = new ethers.Contract(contractAddress, contractABI, signer);

    if (window.ethereum && window.ethereum.on) {
      window.ethereum.on("accountsChanged", () => window.location.reload());
    }

    return true;
  } catch (e) {
    console.error("connectWallet error", e);
    return false;
  }
}

/* 2. CONNECT + REDIRECT (index) */
async function connectAndRedirect() {
  const ok = await connectWallet();
  const statusEl = document.getElementById("status");
  if (statusEl) statusEl.innerText = ok ? "✅ Wallet connected!" : "❌ Wallet connection failed";
  if (!ok) return;

  const address = await signer.getAddress();
  let role = "UNREGISTERED";
  try { role = await contract.getUserRole(address); } catch (_) {}
  if (role === "UNREGISTERED") window.location.href = "unregistered.html";
  else window.location.href = "dashboard.html";
}

/* 3. INIT DASHBOARD */
document.addEventListener("DOMContentLoaded", async () => {
  if (!location.pathname.includes("dashboard")) return;
  const ok = await connectWallet();
  if (!ok) return;
  await checkUserRole();
  listenToEvents();
  if (typeof loadMyProducts === "function") {
    try { await loadMyProducts(); } catch (e) { console.warn(e); }
  }
});

/* 4. ROLE CHECK */
async function checkUserRole() {
  const address = await signer.getAddress();
  let role = "UNREGISTERED";
  try { role = await contract.getUserRole(address); } catch (_) {}
  const walletEl = document.getElementById("walletAddress");
  if (walletEl) walletEl.innerText = `Connected: ${address} (${role})`;
  if (role === "UNREGISTERED") { window.location.href = "unregistered.html"; return; }
  setupRoleBasedSidebar(role);
}

/* 5. SIDEBAR */
function setupRoleBasedSidebar(role) {
  const navArea = document.getElementById("navArea");
  if (!navArea) return;
  navArea.innerHTML = "<h3 style='text-align:center;'>Navigation</h3>";
  const addButton = (label, section) => {
    const btn = document.createElement("button");
    btn.innerText = label;
    btn.className = "nav-btn";
    btn.onclick = () => showSection(section);
    navArea.appendChild(btn);
  };

  if (role === "ADMIN") { addButton("Role Management", "roleManagementSection"); addButton("Pending Requests", "pendingRequestsSection"); }
  if (role === "MANUFACTURER") { addButton("Create Product", "createProductSection"); addButton("All Products", "allProductsSection"); }
  // if (role === "RETAILER") addButton("Transfer Product", "transferSection");
  if (role === "ADMIN" || role === "AUDITOR") addButton("All Products", "allProductsSection");

  addButton("View Product", "viewSection");
  addButton("My Products", "myProductsSection");
  const btn = document.createElement("button");
  btn.innerText = "Blockchain Events";
  btn.className = "nav-btn";
  btn.onclick = () => {
    showSection("eventLogSection");
    loadRecentEvents();   // 🚀 Auto-load events
  };
  navArea.appendChild(btn);


  document.querySelectorAll("main section").forEach(s => s.style.display = "none");
  const first = navArea.querySelector(".nav-btn"); if (first) first.click();
}

function showSection(sectionId) {
  document.querySelectorAll("main section").forEach(sec => sec.style.display = "none");
  const sec = document.getElementById(sectionId);
  if (sec) sec.style.display = "block";
}

/* 6. LOGOUT */
function logout() {
  localStorage.clear();
  alert("Logged out!");
  location.href = "index.html";
}

/* 7. ADMIN: grant/revoke */
async function grantRole() {
  const role = (document.getElementById("roleName") || {}).value?.toUpperCase();
  const addr = (document.getElementById("roleAddress") || {}).value?.trim();
  if (!role || !addr) return alert("Both fields required!");
  try { const tx = await contract.grantRole(role, addr); await tx.wait(); alert(`Granted ${role}`); } catch (e) { alert(e.message); }
}
async function revokeRole() {
  const role = (document.getElementById("roleName") || {}).value?.toUpperCase();
  const addr = (document.getElementById("roleAddress") || {}).value?.trim();
  try { const tx = await contract.revokeRole(role, addr); await tx.wait(); alert(`Revoked ${role}`); } catch (e) { alert(e.message); }
}

/* 8. REQUEST ROLE (unregistered) */
async function requestUserRole() {
  await connectWallet();
  const select = document.getElementById("requestedRole");
  const status = document.getElementById("status");
  if (!select || !select.value) { if (status) status.innerText = "Please select a role"; return; }
  try { const tx = await contract.requestRole(select.value); await tx.wait(); if (status) status.innerText = "🎉 Role request submitted!"; } catch (e) { if (status) status.innerText = "Error: " + e.message; }
}

/* 9. CREATE & TRANSFER */
async function createProduct() {
  const name = document.getElementById("productName").value.trim();
  const company = document.getElementById("companyName").value.trim();
  const batch = document.getElementById("batchNumber").value.trim();
  const location = document.getElementById("manufactureLocation").value.trim();
  const category = document.getElementById("productCategory").value.trim();
  const metaInput = document.getElementById("productMeta").value.trim();

  if (!name || !company || !batch || !location || !category) {
    return alert("⚠ Please fill all required fields.");
  }

  // metadata gets stored as JSON string on blockchain
  const metadata = JSON.stringify({
    company,
    batch,
    location,
    category,
    link: metaInput || "N/A"
  });

  try {
    const tx = await contract.createProduct(name, 1, metadata);
    await tx.wait();
    alert("🎉 Product created successfully!");
    await loadMyProducts();
  } catch (e) {
    console.error(e);
    alert("Error: " + (e?.message || e));
  }
}

async function transferOwnership() {
  const id = (document.getElementById("transferProductId") || {}).value;
  const newOwner = (document.getElementById("newOwner") || {}).value;
  try { const tx = await contract.transferOwnership(id, newOwner); await tx.wait(); alert("Transferred!"); } catch (e) { alert(e.message); }
}

/* 10. HELPERS: next-owner logic (Option B) */
function safeParseInt(v) { const n = Number(v); return Number.isNaN(n) ? 0 : n; }
// next-owner required for Packed (1), InTransit (3), Delivered (5)
function stateRequiresNextOwner(state) { return Number(state) === 1 || Number(state) === 3 || Number(state) === 5; }
async function fetchNextOwnersForState(state) {
  state = Number(state);
  if (state === 1) return await contract.getAllShippers();       // Packed -> choose shipper
  if (state === 3) return await contract.getAllWarehouses();    // InTransit -> choose warehouse (Option B)
  if (state === 5) return await contract.getAllRetailers();     // Delivered -> choose retailer
  return [];
}

/* 11. MY PRODUCTS: show only currently owned products (currentOwner == me) */
async function loadMyProducts() {
  const container = document.getElementById("myProductsContainer");
  if (!container) return;
  container.innerHTML = "Loading...";
  if (!signer) await connectWallet();
  const me = (await signer.getAddress()).toLowerCase();

  const total = Number(await contract.getNextProductId());
  const states = ["Created","Packed","Shipped","InTransit","Received","Delivered","Recalled"];
  let out = "";

  for (let i = 1; i < total; i++) {
    let p;
    try { p = await contract.viewProduct(i); } catch (_) { continue; }
    if ((p.currentOwner || "").toLowerCase() !== me) continue; // ONLY current-owned
    const stateIndex = Number(p.state);

    out += `<div id="product-card-${p.id}" style="border:1px solid #ccc;padding:12px;margin:8px;border-radius:8px;">
      <strong>ID:</strong> ${p.id}<br>
      <strong>Name:</strong> ${p.name}<br>
      <strong>Qty:</strong> ${p.quantity}<br>
      <strong>State:</strong> ${states[stateIndex]}<br>
      <strong>Owner:</strong> ${p.currentOwner}<br>`;

    // Show possible transitions only for the owner (owner always controls their product)
    // Allowed transitions from owner's perspective:
    // If owner is manufacturer and state=0 -> can mark Packed (1)
    // If owner is shipper and state=1 -> can mark InTransit (3) by selecting warehouse
    // If owner is shipper and state=2 -> can mark InTransit (3) by selecting warehouse
    // If owner is warehouse and state=3 -> can mark Received (4) or Delivered (5 by selecting retailer)
    // For simplicity, show generic next-state select matching contract rules by checking role
    // We'll fetch role for 'me' to decide allowed transitions
    const role = await contract.getUserRole(me);

    // Compute allowed next states for this owner (same logic as allowedNextStatesFor in earlier code)
    const allowed = [];
    const s = stateIndex;
    if (role === "MANUFACTURER" && s === 0) allowed.push({ value: 1, label: "Packed" });
    if (role === "SHIPPER") {
      if (s === 1) allowed.push({ value: 2, label: "Shipped" }); // shipper picks warehouse at InTransit
      if (s === 2) allowed.push({ value: 3, label: "InTransit" });
    }
    if (role === "WAREHOUSE") {
    if (s === 3) {
        // When product arrives at warehouse
        allowed.push({ value: 4, label: "Received" });
        allowed.push({ value: 5, label: "Delivered" });
    }
    if (s === 4) {
        // After warehouse marks Received → they must still deliver
        allowed.push({ value: 5, label: "Delivered" });
    }
}

    // RETAILER — Sell Product instead of transitions
    if (role === "RETAILER" && p.currentOwner.toLowerCase() === me) {
        out += `
          <div style="margin-top:12px;">
            <button class="nav-btn" onclick="sellProduct(${p.id})">Sell Product</button>
          </div>
        `;
        out += `</div>`;   // close card wrapper
        continue;          // Retailer should NOT see state transitions
    }


    if (allowed.length === 0) {
      out += `<div style="margin-top:8px;"><em>No transitions available</em></div>`;
    } else {
      out += `<div style="margin-top:8px;">
        <label>Next State</label>
        <select id="state-select-${p.id}" style="width:100%;padding:8px;margin-top:4px;">
          <option value="">Select</option>
          ${allowed.map(a => `<option value="${a.value}">${a.label}</option>`).join("")}
        </select>

        <div id="next-owner-wrapper-${p.id}" style="display:none;margin-top:8px;">
          <label>Choose Next Owner</label>
          <select id="owner-select-${p.id}" style="width:100%;padding:8px;"></select>
        </div>

        <button class="nav-btn" id="update-btn-${p.id}" style="margin-top:10px;">Update</button>
      </div>`;
    }

    out += `</div>`;
  }

  container.innerHTML = out;

  // Attach listeners for each card
  for (let i = 1; i < total; i++) {
    try {
      const stateSelect = document.getElementById(`state-select-${i}`);
      const updateBtn = document.getElementById(`update-btn-${i}`);
      const ownerWrapper = document.getElementById(`next-owner-wrapper-${i}`);
      const ownerSelect = document.getElementById(`owner-select-${i}`);

      if (!stateSelect || !updateBtn) continue;

      stateSelect.addEventListener("change", async (ev) => {
        const nextState = safeParseInt(ev.target.value);
        if (!stateRequiresNextOwner(nextState)) {
          if (ownerWrapper) ownerWrapper.style.display = "none";
          if (ownerSelect) ownerSelect.innerHTML = "";
          return;
        }
        if (ownerWrapper) ownerWrapper.style.display = "block";
        if (ownerSelect) {
          ownerSelect.innerHTML = "<option>Loading...</option>";
          try {
            const list = await fetchNextOwnersForState(nextState);
            ownerSelect.innerHTML = list.length ? list.map(a => `<option value="${a}">${a}</option>`).join("") : `<option value="">No eligible addresses</option>`;
          } catch (e) {
            ownerSelect.innerHTML = `<option value="">Error loading</option>`;
            console.error(e);
          }
        }
      });

      updateBtn.addEventListener("click", async () => {
        const nextState = safeParseInt(stateSelect.value);
        if (!nextState) return alert("Select next state");

        try {
          let tx;
          if (stateRequiresNextOwner(nextState)) {
            const newOwner = ownerSelect.value;
            if (!newOwner) return alert("Please select the next owner");
            // call atomic function
            tx = await contract.updateStateAndTransfer(i, nextState, newOwner);
          } else {
            // call simple state update (Received or Shipped etc.)
            tx = await contract.updateProductState(i, nextState);
          }
          await tx.wait();
          alert("State updated!");
          await loadMyProducts();
        } catch (e) {
          console.error(e);
          alert("Error: " + (e && e.message ? e.message : e));
        }
      });

    } catch (_) { /* ignore per-card errors */ }
  }
}

/* 12. VIEW PRODUCT + HISTORY (WITH TIMESTAMPS) */
async function viewProduct() {
  if (!provider || !contract) {
    const ok = await connectWallet();
    if (!ok) {
      alert("Please connect your wallet to view products.");
      return;
    }
  }
  const id = (document.getElementById("viewProductId") || {}).value;
  const details = document.getElementById("productDetails");
  if (!id) { if (details) details.innerText = "Please enter a product ID."; return; }

  try {
    const p = await contract.viewProduct(id);

    const stateNames = [
      "Created",
      "Packed",
      "Shipped",
      "InTransit",
      "Received",
      "Delivered",
      "Recalled"
    ];

    /* 🟦 Load ALL event logs for this product ID */
    const eventFilters = [
      contract.filters.ProductCreated(id),
      contract.filters.ProductStateUpdated(id, null),
      contract.filters.OwnershipTransferred(id, null, null)
    ];

    let logs = [];

    for (const f of eventFilters) {
      const events = await contract.queryFilter(f, 0, "latest");
      logs.push(...events);
    }

    // Sort chronologically
    logs.sort((a, b) => a.blockNumber - b.blockNumber);

    /* 🟦 Build history with timestamps */
    let historyText = "\n\n📜 PRODUCT HISTORY\n------------------\n";

    for (let i = 0; i < logs.length; i++) {
      const ev = logs[i];
      const block = await provider.getBlock(ev.blockNumber);
      const timestamp = new Date(block.timestamp * 1000).toLocaleString();

      let stateName = "";
      let owner = "N/A";

      if (ev.event === "ProductCreated") {
        stateName = "Created";
        owner = ev.args.creator;
      }
      else if (ev.event === "ProductStateUpdated") {
        const index = Number(ev.args.newState);
        stateName = stateNames[index] || `Unknown(${index})`;
        owner = p.currentOwner;
      }
      else if (ev.event === "OwnershipTransferred") {
        owner = ev.args.to;
      }

      historyText += `Step ${i + 1}:\n`;
      historyText += `  Event: ${ev.event}\n`;
      historyText += `  State: ${stateName}\n`;
      historyText += `  Owner: ${owner}\n`;
      historyText += `  Time: ${timestamp}\n\n`;
    }

    /* 🟦 Current Product Summary */
    if (details) {
      details.innerText =
        "📦 CURRENT PRODUCT DATA\n------------------------\n" +
        `ID: ${p.id}\nName: ${p.name}\nQuantity: ${p.quantity}\nMetadata: ${p.metadata}\n` +
        `Current Owner: ${p.currentOwner}\n` +
        `Current State: ${stateNames[Number(p.state)]}\n` +
        `Created At: ${new Date(Number(p.createdAt) * 1000).toLocaleString()}\n` +
        historyText;
    }

  } catch (e) {
    if (details) details.innerText = "❌ Error: " + (e?.message || e);
  }
}



async function loadAllProducts() {

  // Ensure provider + contract exist (public users also need blockchain read access)
  if (!provider || !contract) {
    const ok = await connectWallet();
    if (!ok) {
      alert("Please connect your wallet to view products.");
      return;
    }
  }

  const total = Number(await contract.getNextProductId());
  const tbody = document.querySelector("#productsTable tbody");
  if (!tbody) return;

  tbody.innerHTML = "";
  const states = ["Created","Packed","Shipped","InTransit","Received","Delivered","Recalled"];

  for (let i = 1; i < total; i++) {
    try {
      const p = await contract.viewProduct(i);

      tbody.innerHTML += `
        <tr>
          <td>${p.id}</td>
          <td>${p.name}</td>
          <td>${p.quantity}</td>
          <td>${p.currentOwner}</td>
          <td>${states[Number(p.state)]}</td>
        </tr>`;
    } catch (err) {
      console.error("Error loading product:", err);
    }
  }
}


/* 14. EVENTS */
function listenToEvents() {
  if (!contract || !contract.on) return;
  try {
    contract.on("ProductCreated", (id, creator) => logEvent(`Product ${id} created by ${creator}`));
    contract.on("OwnershipTransferred", (id, from, to) => logEvent(`Product ${id} transferred ${from} → ${to}`));
    contract.on("ProductStateUpdated", (id, st) => logEvent(`Product ${id} state → ${st}`));
  } catch (e) { console.warn("Event listener failed", e); }
}

function logEvent(msg) {
  const el = document.getElementById("eventLog");
  if (!el) return;
  el.textContent = `${msg}\n${el.textContent}`;
}

/* 15. PENDING REQUESTS (ADMIN) */
async function viewPendingRequests() {
  const container = document.getElementById("pendingRequestsContainer");
  if (!container) return;
  container.innerHTML = "Loading...";
  try {
    const reqs = await contract.getPendingRequests();
    if (!reqs || reqs.length === 0) { container.innerHTML = "<p>No pending requests.</p>"; return; }
    let html = `<table border="1" cellpadding="8" style="width:100%; border-collapse:collapse;"><tr style="background:#f2f2f2;"><th>Wallet Address</th><th>Requested Role</th><th>Status</th><th>Action</th></tr>`;
    reqs.forEach(r => {
      html += `<tr><td>${r.user}</td><td>${r.requestedRole}</td><td>${r.approved ? "✔ Approved" : "⏳ Pending"}</td><td><button onclick="approveRequest('${r.requestedRole}','${r.user}')">Approve</button></td></tr>`;
    });
    html += "</table>";
    container.innerHTML = html;
  } catch (err) { container.innerHTML = `<p style="color:red;">Error: ${err.message}</p>`; }
}

async function approveRequest(role, user) {
  try { const tx = await contract.grantRole(role.toUpperCase(), user); await tx.wait(); alert("Approved"); viewPendingRequests(); } catch (e) { alert(e.message); }
}

/* 16. Request Role from Index */
async function requestRoleFromIndex() {
  await connectWallet();
  const role = (document.getElementById("requestedRole") || {}).value;
  try { const tx = await contract.requestRole(role); await tx.wait(); alert("Role request sent!"); } catch (e) { alert(e.message); }
}

/* 17. Connect and show request (unregistered page) */
async function connectAndShowRequest() {
  await connectWallet();
  const address = await signer.getAddress();
  const role = await contract.getUserRole(address);
  const walletEl = document.getElementById("walletAddress");
  if (walletEl) walletEl.innerText = `Connected: ${address} (${role})`;
  if (role === "UNREGISTERED") {
    const sec = document.getElementById("unregisteredSection");
    if (sec) sec.style.display = "block";
  } else alert("You already have a role: " + role);
}

async function sellProduct(id) {
  const newOwner = prompt("Enter buyer wallet address:");

  if (!newOwner || !newOwner.startsWith("0x") || newOwner.length !== 42) {
    alert("Invalid address!");
    return;
  }

  try {
    const tx = await contract.transferOwnership(id, newOwner);
    await tx.wait();
    alert(`Product ${id} successfully sold to ${newOwner}`);
    loadMyProducts();  // refresh products
  } catch (e) {
    console.error(e);
    alert("Error: " + e.message);
  }
}


/* 18. RECENT EVENTS (Last 10 Minutes + Auto Refresh Every 10s) */

/* 18. LOAD EVENTS FROM LAST 10 MINUTES (WORKS ON ALL NETWORKS) */

async function loadRecentEvents() {

  if (!provider || !signer || !contract) {
    const ok = await connectWallet();
    if (!ok) {
      document.getElementById("eventLog").innerText = "❌ Wallet connection required.";
      return;
    }
  }
  const logEl = document.getElementById("eventLog");
  if (!logEl) return;

  logEl.innerText = "⏳ Fetching events from last 10 minutes...\n";

  try {
    const latestBlock = await provider.getBlockNumber();
    const blockInfo = await provider.getBlock(latestBlock);
    const nowTs = blockInfo.timestamp;
    const tenMinAgo = nowTs - 600;

    let eventsOut = [];

    // Get filters
    const createdFilter   = contract.filters.ProductCreated();
    const transferFilter  = contract.filters.OwnershipTransferred();
    const updateFilter    = contract.filters.ProductStateUpdated();

    // Fetch logs per event type
    const createdLogs  = await contract.queryFilter(createdFilter, latestBlock - 300, latestBlock);
    const transferLogs = await contract.queryFilter(transferFilter, latestBlock - 300, latestBlock);
    const updateLogs   = await contract.queryFilter(updateFilter, latestBlock - 300, latestBlock);

    const allLogs = [...createdLogs, ...transferLogs, ...updateLogs];

    for (const log of allLogs) {
      const block = await provider.getBlock(log.blockNumber);
      if (block.timestamp >= tenMinAgo) {
        eventsOut.push({
          name: log.event,
          args: log.args,
          time: new Date(block.timestamp * 1000).toLocaleString()
        });
      }
    }

    if (eventsOut.length === 0) {
      logEl.innerText = "No blockchain events in the last 10 minutes.";
      return;
    }

    // Latest first
    eventsOut.reverse();

    let output = "📜 EVENTS FROM LAST 10 MINUTES\n==============================\n\n";

    for (const e of eventsOut) {
      output += `🔹 Event: ${e.name}\n`;
      output += `   Time: ${e.time}\n`;
      for (const key in e.args) {
        if (isNaN(key)) output += `   ${key}: ${e.args[key]}\n`;
      }
      output += "\n";
    }

    logEl.innerText = output;

  } catch (err) {
    logEl.innerText = "❌ Error: " + err.message;
    console.error(err);
  }
}

/* Refresh every 10s when the tab is visible */
setInterval(() => {
  const sec = document.getElementById("eventLogSection");
  if (sec && sec.style.display !== "none") loadRecentEvents();
}, 100000);
