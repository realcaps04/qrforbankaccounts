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
  normalizeBankName,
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

/** Encode UPI query values; spaces as %20 (GPay rejects `+`). */
export function upiEncode(value) {
  return encodeURIComponent(String(value));
}

/**
 * Bank-account UPI QR — Account Number + IFSC (no UPI ID).
 *
 * Match the proven public bank-account QR shape used by NPCI tools:
 *   upi://pay?pa=ACCOUNT@IFSC.ifsc.npci&pn=NAME&cu=INR
 *
 * - `pa` stays unencoded (@ must remain literal)
 * - `pn` is mandatory per NPCI linking spec; use exact passbook/CBS name
 * - no `mc` / `tr` / `tid` (merchant tags break personal Account+IFSC pays)
 */
export function buildUpiPayUri({ pa, pn, am, tn }) {
  const name = normalizeBankName(pn);
  if (!name) throw new Error("Payee name (pn) is required.");
  if (!pa) throw new Error("Payee address (pa) is required.");

  const parts = [`pa=${pa}`, `pn=${upiEncode(name)}`];
  if (am) parts.push(`am=${am}`);
  parts.push("cu=INR");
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
    in_amt: validateAmount(f.in_amt),
    in_note: validateNote(f.in_note),
  };

  if (opts.requireVerifiedIfsc) {
    if (!opts.ifscInfo) {
      fieldErrors.in_ifsc = fieldErrors.in_ifsc || "Verify the IFSC to confirm the bank branch.";
    } else if (opts.ifscInfo.ifsc !== clean(f.in_ifsc).toUpperCase()) {
      fieldErrors.in_ifsc = "IFSC changed — verify again.";
    } else if (!opts.payeeConfirmed) {
      fieldErrors.payee = "Confirm the name matches the bank passbook and this branch is correct.";
    } else if (opts.ifscInfo.upi === false && opts.ifscInfo.imps === false) {
      fieldErrors.in_ifsc = "This branch may not support UPI/IMPS. Try BHIM or the bank’s own app.";
    }
  }

  const messages = Object.values(fieldErrors).filter(Boolean);
  if (messages.length) throw new ValidationError(messages, fieldErrors);

  const name = normalizeBankName(f.in_name);
  const acc = digitsOnly(f.in_acc);
  const ifsc = clean(f.in_ifsc).toUpperCase();
  const note = clean(f.in_note).replace(/\s+/g, " ");
  const amtRaw = clean(f.in_amt).replace(/,/g, "");
  const amount = amtRaw ? Number(amtRaw).toFixed(2) : null;

  // Keep pa unencoded: only [0-9A-Z@.] — encoding @ breaks several apps.
  const pa = `${acc}@${ifsc}.ifsc.npci`;
  const payload = buildUpiPayUri({ pa, pn: name, am: amount, tn: note || "" });

  const bankLine = opts.ifscInfo
    ? `\n${opts.ifscInfo.bank} · ${opts.ifscInfo.branch}`
    : "";

  return {
    payload,
    ecl: "M",
    caption: `${name}\nA/c ${maskAcc(acc)} · ${ifsc}${bankLine}${amount ? `\n₹${amount}` : ""}`,
    ifscInfo: opts.ifscInfo || null,
    pa,
    bankName: name,
  };
}

function maskAcc(acc) {
  return acc.length > 4 ? "•".repeat(Math.min(acc.length - 4, 6)) + acc.slice(-4) : acc;
}

export { ValidationError };
