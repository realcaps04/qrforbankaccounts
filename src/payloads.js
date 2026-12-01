// India bank-account QR only: NPCI ACCOUNT@IFSC.ifsc.npci
import {
  IFSC_RE,
  validateName,
  validateAccount,
  validateAccountConfirm,
  validateIfscFormat,
  validateAmount,
  validateNote,
  digitsOnly,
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
 * Bank-account UPI QR (P2P).
 * Minimal params only — merchant fields break payments.
 * `pn` is omitted so apps can show the bank CBS name from Validate Address
 * instead of a QR label (NPCI OC-101A). Name is still collected for your caption/print.
 */
export function buildUpiPayUri({ pa, am, tn }) {
  const parts = [`pa=${pa}`];
  if (am) parts.push(`am=${am}`);
  parts.push("cu=INR");
  if (tn) {
    const encoded = encodeURIComponent(tn);
    parts.push(`tn=${encoded}`);
  }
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
      fieldErrors.in_ifsc = "This branch may not support UPI/IMPS. Try another account or bank app (BHIM / GPay).";
    }
  }

  const messages = Object.values(fieldErrors).filter(Boolean);
  if (messages.length) throw new ValidationError(messages, fieldErrors);

  const name = clean(f.in_name).replace(/\s+/g, " ");
  const acc = digitsOnly(f.in_acc);
  const ifsc = clean(f.in_ifsc).toUpperCase();
  const note = clean(f.in_note).replace(/\s+/g, " ");
  const amtRaw = clean(f.in_amt).replace(/,/g, "");
  const amount = amtRaw ? Number(amtRaw).toFixed(2) : null;

  const pa = `${acc}@${ifsc}.ifsc.npci`;
  const payload = buildUpiPayUri({ pa, am: amount, tn: note || "" });

  const bankLine = opts.ifscInfo
    ? `\n${opts.ifscInfo.bank} · ${opts.ifscInfo.branch}`
    : "";

  return {
    payload,
    ecl: "M",
    caption: `${name}\nA/c ${maskAcc(acc)} · ${ifsc}${bankLine}${amount ? `\n₹${amount}` : ""}`,
    ifscInfo: opts.ifscInfo || null,
    pa,
  };
}

function maskAcc(acc) {
  return acc.length > 4 ? "•".repeat(Math.min(acc.length - 4, 6)) + acc.slice(-4) : acc;
}

export { ValidationError };
