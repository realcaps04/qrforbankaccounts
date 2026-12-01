import QRCode from "qrcode";
import { buildIndia, ValidationError } from "./payloads.js";
import {
  fieldValidators,
  lookupIfsc,
  validateIfscFormat,
  digitsOnly,
} from "./validate.js";

let current = null;
let ifscInfo = null;
let ifscLookupToken = 0;

const $ = (sel) => document.querySelector(sel);
const form = $("#form");
const canvas = $("#qr");
const errorsEl = $("#errors");
const qrWrap = $("#qrWrap");
const payeeCard = $("#payeeCard");
const payeeConfirm = $("#payeeConfirm");
const verifyBtn = $("#verifyIfsc");

const FIELD_IDS = ["in_name", "in_acc", "in_acc2", "in_ifsc", "in_amt", "in_note", "payee"];

function setFieldState(name, message, ok = false) {
  const field = document.querySelector(`[data-field="${name}"]`) || (name === "payee" ? payeeCard : null);
  const msgEl = $(`#err_${name}`);
  const input = form.elements[name];
  if (msgEl) {
    msgEl.textContent = message || "";
    msgEl.classList.toggle("ok", Boolean(ok && !message));
  }
  if (field) {
    field.classList.toggle("invalid", Boolean(message));
    field.classList.toggle("valid", Boolean(ok && !message));
  }
  if (input && input.setAttribute) {
    input.setAttribute("aria-invalid", message ? "true" : "false");
  }
}

function clearFieldStates() {
  FIELD_IDS.forEach((id) => setFieldState(id, ""));
  errorsEl.innerHTML = "";
}

function applyFieldErrors(fieldErrors = {}) {
  FIELD_IDS.forEach((id) => setFieldState(id, fieldErrors[id] || ""));
}

function validateOne(name) {
  const validators = fieldValidators(form);
  if (!validators[name]) return true;
  // Soft mode while typing: don't shout "required" on empty optional-feeling clears
  const value = form.elements[name]?.value ?? "";
  let msg = validators[name]();
  if (!value.trim() && name !== "in_acc2") {
    // keep required errors only after blur/submit; while empty mid-edit clear
    if (document.activeElement === form.elements[name]) msg = null;
  }
  if (name === "in_acc" && digitsOnly(form.in_acc2.value)) {
    const confirmMsg = validators.in_acc2();
    setFieldState("in_acc2", confirmMsg, !confirmMsg && Boolean(form.in_acc2.value));
  }
  const ok = !msg && Boolean(value.trim());
  setFieldState(name, msg, ok);
  return !msg;
}

function clearPayeeVerification(reasonMsg) {
  ifscInfo = null;
  payeeConfirm.checked = false;
  payeeCard.classList.add("hidden");
  setFieldState("payee", "");
  if (reasonMsg) setFieldState("in_ifsc", reasonMsg);
}

async function verifyIfsc({ auto = false } = {}) {
  const ifsc = form.in_ifsc.value.trim().toUpperCase();
  form.in_ifsc.value = ifsc;
  const formatErr = validateIfscFormat(ifsc);
  if (formatErr) {
    clearPayeeVerification();
    setFieldState("in_ifsc", formatErr);
    return false;
  }

  const token = ++ifscLookupToken;
  verifyBtn.disabled = true;
  verifyBtn.textContent = "Checking…";
  setFieldState("in_ifsc", auto ? "Verifying IFSC…" : "Verifying IFSC against RBI records…");

  try {
    const info = await lookupIfsc(ifsc);
    if (token !== ifscLookupToken) return false;
    ifscInfo = info;
    $("#payeeBank").textContent = info.bank || "—";
    $("#payeeBranch").textContent = info.branch || "—";
    $("#payeeCity").textContent = [info.city, info.state].filter(Boolean).join(", ") || "—";
    $("#payeeIfsc").textContent = info.ifsc;
    const rails = [];
    if (info.upi) rails.push("UPI");
    if (info.imps) rails.push("IMPS");
    if (info.neft) rails.push("NEFT");
    $("#payeeRails").textContent = rails.length
      ? `Supported: ${rails.join(" · ")}`
      : "UPI/IMPS support not confirmed for this branch — test with ₹1 first.";
    payeeCard.classList.remove("hidden");
    payeeConfirm.checked = false;
    setFieldState("in_ifsc", `${info.bank} — ${info.branch}`, true);
    setFieldState("payee", "");
    return true;
  } catch (err) {
    if (token !== ifscLookupToken) return false;
    clearPayeeVerification();
    setFieldState("in_ifsc", err.message || "Could not verify IFSC.");
    return false;
  } finally {
    if (token === ifscLookupToken) {
      verifyBtn.disabled = false;
      verifyBtn.textContent = "Verify";
    }
  }
}

document.querySelectorAll("input.upper").forEach((el) =>
  el.addEventListener("input", () => {
    const pos = el.selectionStart;
    el.value = el.value.toUpperCase();
    el.setSelectionRange(pos, pos);
  })
);

["in_name", "in_acc", "in_acc2", "in_amt", "in_note"].forEach((name) => {
  const el = form.elements[name];
  el.addEventListener("blur", () => validateOne(name));
  el.addEventListener("input", () => {
    if (name === "in_acc") el.value = el.value.replace(/\D/g, "");
    if (name === "in_acc2") el.value = el.value.replace(/\D/g, "");
    validateOne(name);
    resetQr();
  });
});

form.in_ifsc.addEventListener("input", () => {
  const v = form.in_ifsc.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11);
  form.in_ifsc.value = v;
  if (ifscInfo && ifscInfo.ifsc !== v) clearPayeeVerification();
  const formatErr = validateIfscFormat(v, { required: false });
  if (!v) {
    setFieldState("in_ifsc", "");
  } else if (formatErr) {
    setFieldState("in_ifsc", formatErr);
  } else {
    setFieldState("in_ifsc", "Format looks good — click Verify", true);
  }
  resetQr();
});

form.in_ifsc.addEventListener("blur", () => {
  const v = form.in_ifsc.value.trim();
  if (v.length === 11 && !validateIfscFormat(v) && !ifscInfo) verifyIfsc({ auto: true });
  else validateOne("in_ifsc");
});

verifyBtn.addEventListener("click", () => verifyIfsc());

const TEST_DETAILS = {
  in_name: "SAJI kurian",
  in_acc: "13335500010785",
  in_acc2: "13335500010785",
  in_ifsc: "FDRL0001333",
  in_amt: "",
  in_note: "",
};

$("#autofillTest").addEventListener("click", async () => {
  clearFieldStates();
  resetQr();
  form.in_name.value = TEST_DETAILS.in_name;
  form.in_acc.value = TEST_DETAILS.in_acc;
  form.in_acc2.value = TEST_DETAILS.in_acc2;
  form.in_ifsc.value = TEST_DETAILS.in_ifsc;
  form.in_amt.value = TEST_DETAILS.in_amt;
  form.in_note.value = TEST_DETAILS.in_note;
  ["in_name", "in_acc", "in_acc2"].forEach((name) => validateOne(name));
  await verifyIfsc();
});

payeeConfirm.addEventListener("change", () => {
  setFieldState("payee", payeeConfirm.checked ? "" : "");
  if (payeeConfirm.checked) setFieldState("payee", "Payee confirmed", true);
  resetQr();
});

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorsEl.innerHTML = "";

  // Run all field validators first for inline messages
  const validators = fieldValidators(form);
  const fieldErrors = {};
  for (const [name, fn] of Object.entries(validators)) {
    const msg = fn();
    if (msg) fieldErrors[name] = msg;
    else if (form.elements[name]?.value?.trim()) setFieldState(name, "", true);
  }
  applyFieldErrors(fieldErrors);

  if (!ifscInfo || ifscInfo.ifsc !== form.in_ifsc.value.trim().toUpperCase()) {
    const ok = await verifyIfsc();
    if (!ok) {
      errorsEl.innerHTML = `<ul><li>Verify a valid IFSC before generating the QR.</li></ul>`;
      return;
    }
  }

  const data = Object.fromEntries(new FormData(form));
  try {
    current = buildIndia(data, {
      requireVerifiedIfsc: true,
      ifscInfo,
      payeeConfirmed: payeeConfirm.checked,
    });
  } catch (err) {
    resetQr();
    const fe = err instanceof ValidationError ? err.fieldErrors : {};
    applyFieldErrors(fe);
    const msgs = err instanceof ValidationError ? err.messages : [err.message];
    errorsEl.innerHTML = `<ul>${msgs.map((m) => `<li>${escapeHtml(m)}</li>`).join("")}</ul>`;
    return;
  }

  clearFieldStates();
  setFieldState("in_ifsc", `${ifscInfo.bank} — ${ifscInfo.branch}`, true);
  setFieldState("payee", "Payee confirmed", true);
  payeeCard.classList.remove("hidden");

  await QRCode.toCanvas(canvas, current.payload, {
    errorCorrectionLevel: current.ecl,
    margin: 4,
    width: 320,
    color: { dark: "#000000", light: "#ffffff" },
  });
  qrWrap.classList.remove("empty");
  $("#caption").textContent = current.caption;
  $("#payload").textContent = current.payload;
  ["#dlPng", "#dlSvg", "#copy"].forEach((id) => ($(id).disabled = false));
  showCollectBox(current, data);
});

function buildPayPageUrl(data, info) {
  const params = new URLSearchParams({
    n: String(data.in_name || "").trim(),
    a: String(data.in_acc || "").replace(/\D/g, ""),
    i: String(data.in_ifsc || "").trim().toUpperCase(),
  });
  const am = String(data.in_amt || "").trim();
  const tn = String(data.in_note || "").trim();
  if (am) params.set("am", Number(am.replace(/,/g, "")).toFixed(2));
  if (tn) params.set("tn", tn);
  if (info?.bank) params.set("b", info.bank);
  return `${location.origin}/pay.html?${params.toString()}`;
}

function showCollectBox(result, data) {
  const box = $("#collectBox");
  const payUrl = buildPayPageUrl(data, result.ifscInfo);
  const qs = result.payload.replace(/^upi:\/\/pay\?/, "");
  $("#openUpi").href = result.payload;
  $("#openGpay").href = `tez://upi/pay?${qs}`;
  $("#shareWa").href = `https://wa.me/?text=${encodeURIComponent(
    `Please pay to my bank account.\nName: ${data.in_name}\nA/c: ${data.in_acc}\nIFSC: ${data.in_ifsc}${
      result.ifscInfo?.bank ? `\nBank: ${result.ifscInfo.bank}` : ""
    }\n\nPay page: ${payUrl}`
  )}`;
  $("#payLinkPreview").textContent = payUrl;
  $("#copyAcc").dataset.copy = String(data.in_acc || "").replace(/\D/g, "");
  $("#copyIfsc").dataset.copy = String(data.in_ifsc || "").trim().toUpperCase();
  box.dataset.payUrl = payUrl;
  box.classList.remove("hidden");
}

function resetQr() {
  current = null;
  qrWrap.classList.add("empty");
  $("#caption").textContent = "";
  $("#payload").textContent = "";
  ["#dlPng", "#dlSvg", "#copy"].forEach((id) => ($(id).disabled = true));
  $("#collectBox")?.classList.add("hidden");
}

$("#dlPng").addEventListener("click", async () => {
  if (!current) return;
  const url = await QRCode.toDataURL(current.payload, {
    errorCorrectionLevel: current.ecl,
    margin: 4,
    width: 1024,
  });
  download(url, "bank-qr.png");
});

$("#dlSvg").addEventListener("click", async () => {
  if (!current) return;
  const svg = await QRCode.toString(current.payload, {
    type: "svg",
    errorCorrectionLevel: current.ecl,
    margin: 4,
  });
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  download(url, "bank-qr.svg");
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$("#copy").addEventListener("click", async () => {
  if (!current) return;
  await navigator.clipboard.writeText(current.payload);
  const btn = $("#copy");
  btn.textContent = "Copied!";
  setTimeout(() => (btn.textContent = "Copy UPI link"), 1200);
});

$("#copyPayLink").addEventListener("click", async () => {
  const url = $("#collectBox").dataset.payUrl;
  if (!url) return;
  await navigator.clipboard.writeText(url);
  const btn = $("#copyPayLink");
  btn.textContent = "Pay link copied!";
  setTimeout(() => (btn.textContent = "Copy pay link"), 1200);
});

["#copyAcc", "#copyIfsc"].forEach((id) => {
  $(id).addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    const value = btn.dataset.copy;
    if (!value) return;
    await navigator.clipboard.writeText(value);
    const old = btn.textContent;
    btn.textContent = "Copied!";
    setTimeout(() => (btn.textContent = old), 1000);
  });
});

function download(href, filename) {
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  a.click();
}

const CONTACT_EMAIL = "support@example.com";

QRCode.toCanvas($("#heroQr"), location.origin, {
  margin: 1,
  width: 200,
  errorCorrectionLevel: "M",
  color: { dark: "#10183a", light: "#ffffff" },
});
QRCode.toCanvas($("#featureQr"), `${location.origin}/#generator`, {
  margin: 1,
  width: 160,
  color: { dark: "#10183a", light: "#ffffff" },
});

$("#year").textContent = new Date().getFullYear();

const navToggle = $(".nav-toggle");
navToggle.addEventListener("click", () => {
  const open = document.body.classList.toggle("nav-open");
  navToggle.setAttribute("aria-expanded", open);
});
document.querySelectorAll(".nav-links a, .nav-cta").forEach((a) =>
  a.addEventListener("click", () => {
    document.body.classList.remove("nav-open");
    navToggle.setAttribute("aria-expanded", "false");
  })
);

const quotes = [...document.querySelectorAll(".quote")];
const dots = [...document.querySelectorAll(".dot")];
const initials = quotes.map((q) =>
  q
    .querySelector("cite")
    .textContent.split(/[ ,.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
);
let qi = 0;
function showQuote(i) {
  qi = i;
  quotes.forEach((q, j) => q.classList.toggle("active", j === i));
  dots.forEach((d, j) => d.classList.toggle("active", j === i));
  $("#avatar").textContent = initials[i];
}
dots.forEach((d, i) => d.addEventListener("click", () => showQuote(i)));
setInterval(() => showQuote((qi + 1) % quotes.length), 6000);

$("#contactForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const d = Object.fromEntries(new FormData(f));
  const msgEl = $("#contactMsg");
  const errs = [];
  if (!d.name?.trim()) errs.push("Please enter your name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email ?? "")) errs.push("Please enter a valid email.");
  if (!d.message?.trim()) errs.push("Please write a message.");
  if (!d.agree) errs.push("Please accept the Privacy Policy.");
  if (errs.length) {
    msgEl.innerHTML = `<ul>${errs.map((m) => `<li>${escapeHtml(m)}</li>`).join("")}</ul>`;
    return;
  }
  msgEl.innerHTML = "";
  const subject = encodeURIComponent(`QR for Bank Ac enquiry from ${d.name}`);
  const body = encodeURIComponent(`${d.message}\n\n${d.name}\n${d.email}`);
  location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  f.reset();
});

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
