// ---------- Common items (edit these to match your work) ----------
const QUICK_ITEMS = [
  { desc: "PEB structure – fabrication & supply", hsn: "9954", unit: "MT",  rate: 85000 },
  { desc: "Structural steel fabrication",          hsn: "9988", unit: "kg",  rate: 85 },
  { desc: "Erection of PEB structure",             hsn: "9954", unit: "sqft", rate: 40 },
  { desc: "Roof sheeting (colour coated)",         hsn: "7210", unit: "sqft", rate: 95 },
  { desc: "Wall cladding sheets",                  hsn: "7210", unit: "sqft", rate: 90 },
  { desc: "Purlins / girts supply",                hsn: "7308", unit: "kg",  rate: 80 },
  { desc: "Crane / transport charges",             hsn: "9965", unit: "Lot", rate: 0 },
  { desc: "Labour charges",                        hsn: "9954", unit: "Lot", rate: 0 }
];

const $ = id => document.getElementById(id);
const tbody = document.querySelector("#items tbody");
const STORE = "mew_bills";
const fmt = n => Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// ---------- Rows ----------
function addRow(d = {}) {
  const tr = document.createElement("tr");
  tr.innerHTML = `
    <td class="sr"></td>
    <td><textarea rows="1" class="desc" placeholder="Description">${d.desc || ""}</textarea></td>
    <td><input class="hsn" value="${d.hsn || ""}"></td>
    <td><input class="unit" value="${d.unit || ""}"></td>
    <td class="num"><input class="qty" type="number" min="0" step="any" value="${d.qty ?? ""}"></td>
    <td class="num"><input class="rate" type="number" min="0" step="any" value="${d.rate ?? ""}"></td>
    <td class="amt">0.00</td>
    <td class="no-print"><button class="del" title="Remove row">×</button></td>`;
  tbody.appendChild(tr);
  calc();
}

tbody.addEventListener("input", calc);
tbody.addEventListener("click", e => {
  if (e.target.classList.contains("del")) { e.target.closest("tr").remove(); calc(); }
});

// ---------- Calculation ----------
function calc() {
  let sub = 0;
  [...tbody.rows].forEach((tr, i) => {
    tr.querySelector(".sr").textContent = i + 1;
    const amt = (+tr.querySelector(".qty").value || 0) * (+tr.querySelector(".rate").value || 0);
    tr.querySelector(".amt").textContent = fmt(amt);
    sub += amt;
  });
  const discount = Math.min(+$("discount").value || 0, sub);
  const taxable = sub - discount;
  const gst = taxable * (+$("gstRate").value || 0) / 100;
  const grand = Math.round(taxable + gst);
  const due = grand - (+$("advance").value || 0);

  $("tSub").textContent = fmt(sub);
  $("tCgst").textContent = fmt(gst / 2);
  $("tSgst").textContent = fmt(gst / 2);
  $("tGrand").textContent = "₹ " + fmt(grand);
  $("tDue").textContent = "₹ " + fmt(due);
  $("words").textContent = toWords(grand);
}
["discount", "gstRate", "advance"].forEach(id => $(id).addEventListener("input", calc));

// ---------- Amount in words (Indian system) ----------
function toWords(n) {
  n = Math.round(n);
  if (!n) return "Zero Rupees Only";
  const a = ["","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve",
    "Thirteen","Fourteen","Fifteen","Sixteen","Seventeen","Eighteen","Nineteen"];
  const b = ["","","Twenty","Thirty","Forty","Fifty","Sixty","Seventy","Eighty","Ninety"];
  const two = x => x < 20 ? a[x] : b[Math.floor(x / 10)] + (x % 10 ? " " + a[x % 10] : "");
  const three = x => (x >= 100 ? a[Math.floor(x / 100)] + " Hundred" + (x % 100 ? " " : "") : "") + (x % 100 ? two(x % 100) : "");
  const parts = [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"]];
  let out = "";
  parts.forEach(([v, name]) => {
    if (n >= v) { out += three(Math.floor(n / v)) + " " + name + " "; n %= v; }
  });
  if (n) out += three(n);
  return out.trim() + " Rupees Only";
}

// ---------- Saving / loading ----------
const getBills = () => JSON.parse(localStorage.getItem(STORE) || "{}");
const FIELDS = ["coAddress","coPhone","coGst","clName","clAddress","clGst","clSite","invNo","invDate","invPo",
  "bank","terms","discount","gstRate","advance"];

function collect() {
  const data = { rows: [...tbody.rows].map(tr => ({
    desc: tr.querySelector(".desc").value, hsn: tr.querySelector(".hsn").value,
    unit: tr.querySelector(".unit").value, qty: tr.querySelector(".qty").value,
    rate: tr.querySelector(".rate").value })) };
  FIELDS.forEach(f => data[f] = $(f).value);
  return data;
}
function load(data) {
  FIELDS.forEach(f => $(f).value = data[f] ?? "");
  tbody.innerHTML = "";
  (data.rows.length ? data.rows : [{}]).forEach(addRow);
  calc();
}
function refreshList() {
  const bills = getBills();
  $("savedList").innerHTML = '<option value="">Open saved bill…</option>' +
    Object.keys(bills).sort().reverse().map(k => `<option>${k}</option>`).join("");
}
function nextInvNo() {
  const y = new Date().getFullYear();
  const n = Object.keys(getBills()).length + 1;
  return `MEW/${y}/${String(n).padStart(3, "0")}`;
}
function newBill() {
  load({ rows: [], coAddress: $("coAddress").value, coPhone: $("coPhone").value, coGst: $("coGst").value,
    bank: $("bank").value, terms: $("terms").value, gstRate: 18, discount: 0, advance: 0,
    invNo: nextInvNo(), invDate: new Date().toISOString().slice(0, 10) });
}

$("btnNew").onclick = newBill;
$("btnAddRow").onclick = () => addRow();
$("btnPrint").onclick = () => window.print();
$("btnSave").onclick = () => {
  const no = $("invNo").value.trim();
  if (!no) return alert("Enter an invoice number first.");
  const bills = getBills(); bills[no] = collect();
  localStorage.setItem(STORE, JSON.stringify(bills));
  refreshList(); $("savedList").value = no; alert("Bill " + no + " saved.");
};
$("savedList").onchange = e => { const b = getBills()[e.target.value]; if (b) load(b); };
$("btnDelete").onclick = () => {
  const no = $("savedList").value;
  if (!no || !confirm("Delete bill " + no + "?")) return;
  const bills = getBills(); delete bills[no];
  localStorage.setItem(STORE, JSON.stringify(bills)); refreshList();
};

// Quick-add dropdown
QUICK_ITEMS.forEach((q, i) => $("quickAdd").insertAdjacentHTML("beforeend", `<option value="${i}">${q.desc}</option>`));
$("quickAdd").onchange = e => { if (e.target.value !== "") addRow(QUICK_ITEMS[e.target.value]); e.target.value = ""; };

// Start
refreshList(); newBill();