// India bank-account QR: NPCI ACCOUNT@IFSC.ifsc.npci (optional UPI ID for reliable CBS name)
import {
  IFSC_RE,
  validateName,
  validateAccount,
  validateAccountConfirm,
  validateIfscFormat,
  validateVpa,
  validateAmount,
  validateNote,
  digitsOnly,
  upiEncode,
} from "./validate.js";

class ValidationError extends Error {
  constructor(messages, fieldErrors = {}) {
    super(messages.join("\n"));
    this.messages = messages;
    this.fieldErrors = fieldErrors;
  }
}

const clean = (s) => (s ?? "").toString().trim();

export { IFSC_RE };

/**
 * Build a UPI intent string apps parse for QR scans.
 * GPay/PhonePe show the bank CBS name from Validate Address on `pa` — not the QR `pn`.
 * A real UPI ID in `pa` resolves the banking name; account@IFSC may show a blank name in some apps.
 */
export function buildUpiPayUri({ pa, pn, am, tn }) {
  const parts = [
    `pa=${pa}`,
    `pn=${upiEncode(pn)}`,
    "mc=0000",
    "mode=01",
    "purpose=00",
  ];
  if (am) parts.push(`am=${am}`);
  parts.push("mam=0", "cu=INR");
  if (tn) parts.push(`tn=${upiEncode(tn)}`);
  return `upi://pay?${parts.join("&")}`;
}

/**
 * @param {Record<string, string>} f form values
 * @param {{ ifscInfo?: object|null, payeeConfirmed?: boolean, requireVerifiedIfsc?: boolean }} opts
 */
export function buildIndia(f, opts = {}) {
  const fieldErrors = {
    in_name: validateName(f.in_name),
    in_acc: validateAccount(f.in_acc),
    in_acc2: validateAccountConfirm(f.in_acc, f.in_acc2),
    in_ifsc: validateIfscFormat(f.in_ifsc),
    in_vpa: validateVpa(f.in_vpa),
    in_amt: validateAmount(f.in_amt),
    in_note: validateNote(f.in_note),
  };

  if (opts.requireVerifiedIfsc) {
    if (!opts.ifscInfo) {
      fieldErrors.in_ifsc = fieldErrors.in_ifsc || "Verify the IFSC to confirm the bank branch.";
    } else if (opts.ifscInfo.ifsc !== clean(f.in_ifsc).toUpperCase()) {
      fieldErrors.in_ifsc = "IFSC changed — verify again.";
    } else if (!opts.payeeConfirmed) {
      fieldErrors.payee = "Confirm the payee bank details below before generating.";
    } else if (opts.ifscInfo.upi === false && opts.ifscInfo.imps === false) {
      fieldErrors.in_ifsc = "This branch may not support UPI/IMPS payments. Double-check before sharing.";
    }
  }

  const messages = Object.values(fieldErrors).filter(Boolean);
  if (messages.length) throw new ValidationError(messages, fieldErrors);

  const name = clean(f.in_name).replace(/\s+/g, " ");
  const acc = digitsOnly(f.in_acc);
  const ifsc = clean(f.in_ifsc).toUpperCase();
  const vpa = clean(f.in_vpa).toLowerCase();
  const note = clean(f.in_note).replace(/\s+/g, " ");
  const amtRaw = clean(f.in_amt).replace(/,/g, "");
  const amount = amtRaw ? Number(amtRaw).toFixed(2) : null;

  // Prefer UPI ID when provided — apps resolve CBS banking name from it.
  // Otherwise use NPCI account@IFSC address (name lookup varies by app/bank).
  const pa = vpa || `${acc}@${ifsc}.ifsc.npci`;
  const payload = buildUpiPayUri({ pa, pn: name, am: amount, tn: note || "" });

  const bankLine = opts.ifscInfo
    ? `\n${opts.ifscInfo.bank} · ${opts.ifscInfo.branch}`
    : "";
  const via = vpa ? `\nUPI: ${vpa}` : "";

  return {
    payload,
    ecl: "M",
    caption: `${name}\nA/c ${maskAcc(acc)} · ${ifsc}${via}${bankLine}${amount ? `\n₹${amount}` : ""}`,
    ifscInfo: opts.ifscInfo || null,
    pa,
    usedVpa: Boolean(vpa),
  };
}

function maskAcc(acc) {
  return acc.length > 4 ? "•".repeat(Math.min(acc.length - 4, 6)) + acc.slice(-4) : acc;
}

export { ValidationError };
