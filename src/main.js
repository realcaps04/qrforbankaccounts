import QRCode from "qrcode";
import { buildIndia, ValidationError } from "./payloads.js";

let current = null;

const $ = (sel) => document.querySelector(sel);
const form = $("#form");
const canvas = $("#qr");
const errorsEl = $("#errors");
const qrWrap = $("#qrWrap");

document.querySelectorAll("input.upper").forEach((el) =>
  el.addEventListener("input", () => {
    const pos = el.selectionStart;
    el.value = el.value.toUpperCase();
    el.setSelectionRange(pos, pos);
  })
);

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  errorsEl.innerHTML = "";
  const data = Object.fromEntries(new FormData(form));
  try {
    current = buildIndia(data);
  } catch (err) {
    reset();
    const msgs = err instanceof ValidationError ? err.messages : [err.message];
    errorsEl.innerHTML = `<ul>${msgs.map((m) => `<li>${escapeHtml(m)}</li>`).join("")}</ul>`;
    return;
  }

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
});

function reset() {
  current = null;
  qrWrap.classList.add("empty");
  $("#caption").textContent = "";
  $("#payload").textContent = "";
  ["#dlPng", "#dlSvg", "#copy"].forEach((id) => ($(id).disabled = true));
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
  setTimeout(() => (btn.textContent = "Copy data"), 1200);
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
  width: 180,
  errorCorrectionLevel: "M",
  color: { dark: "#1d2172", light: "#ffffff" },
});
QRCode.toCanvas($("#featureQr"), `${location.origin}/#generator`, {
  margin: 1,
  width: 150,
  color: { dark: "#1d2172", light: "#ffffff" },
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
