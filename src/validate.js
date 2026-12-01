export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const clean = (s) => (s ?? "").toString().trim();
export const digitsOnly = (s) => clean(s).replace(/[\s-]/g, "");

/** @returns {string|null} error message or null if ok */
export function validateName(raw, { required = true } = {}) {
  const name = clean(raw).replace(/\s+/g, " ");
  if (!name) return required ? "Account holder name is required." : null;
  if (name.length < 2) return "Name must be at least 2 characters.";
  if (name.length > 50) return "Name must be at most 50 characters.";
  if (!/^[A-Za-z0-9 .&'-]+$/.test(name))
    return "Use only letters, digits, spaces and . & ' -";
  const letters = (name.match(/[A-Za-z]/g) || []).length;
  if (letters < 2) return "Name must include at least 2 letters (as on the bank account).";
  if (/^\d+$/.test(name)) return "Name cannot be only digits.";
  return null;
}

export function validateAccount(raw, { required = true } = {}) {
  const acc = digitsOnly(raw);
  if (!acc) return required ? "Account number is required." : null;
  if (/\D/.test(clean(raw).replace(/[\s-]/g, ""))) return "Account number must contain digits only.";
  if (acc.length < 9) return `Account number is too short (${acc.length}/9–18 digits).`;
  if (acc.length > 18) return "Account number must be at most 18 digits.";
  if (/^0+$/.test(acc)) return "Account number cannot be all zeros.";
  if (/^(\d)\1+$/.test(acc)) return "Account number looks invalid (all digits the same).";
  return null;
}

export function validateAccountConfirm(accRaw, confirmRaw) {
  const acc = digitsOnly(accRaw);
  const acc2 = digitsOnly(confirmRaw);
  if (!acc2) return "Please re-enter the account number.";
  if (acc !== acc2) return "Account numbers do not match.";
  return null;
}

export function validateIfscFormat(raw, { required = true } = {}) {
  const ifsc = clean(raw).toUpperCase();
  if (!ifsc) return required ? "IFSC code is required." : null;
  if (ifsc.length < 11) return `IFSC is incomplete (${ifsc.length}/11 characters).`;
  if (!IFSC_RE.test(ifsc))
    return "IFSC must be 11 characters: 4 letters, then 0, then 6 letters/digits (e.g. SBIN0001234).";
  return null;
}

export function validateAmount(raw) {
  const v = clean(raw).replace(/,/g, "");
  if (!v) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(v)) return "Amount must be a number with at most 2 decimals.";
  const n = Number(v);
  if (n < 1 || n > 100000) return "Amount must be between ₹1 and ₹1,00,000.";
  return null;
}

export function validateNote(raw) {
  const note = clean(raw).replace(/\s+/g, " ");
  if (!note) return null;
  if (note.length > 50) return "Note must be at most 50 characters.";
  if (!/^[A-Za-z0-9 .,&'#/-]+$/.test(note))
    return "Note may only contain letters, digits, spaces and . , & ' # / -";
  return null;
}

/** Optional UPI ID / VPA — when present, GPay can resolve the bank CBS name. */
export function validateVpa(raw) {
  const vpa = clean(raw).toLowerCase();
  if (!vpa) return null;
  if (vpa.includes(" ")) return "UPI ID cannot contain spaces.";
  if (!/^[a-z0-9][a-z0-9.\-_]{1,255}@[a-z][a-z0-9]{1,63}$/.test(vpa))
    return "Enter a valid UPI ID (e.g. name@okaxis or 98xxxxxxxx@ybl).";
  if (vpa.endsWith(".ifsc.npci")) return "Use a normal UPI ID here, not account@IFSC.";
  return null;
}

/** Encode a UPI query value (spaces become %20, never +). */
export function upiEncode(value) {
  return encodeURIComponent(String(value));
}

/**
 * Look up IFSC in RBI branch data (via Razorpay public IFSC API).
 * @returns {Promise<{bank:string,branch:string,city:string,state:string,address:string,ifsc:string,upi:boolean,imps:boolean,neft:boolean}|null>}
 */
export async function lookupIfsc(raw) {
  const ifsc = clean(raw).toUpperCase();
  const formatErr = validateIfscFormat(ifsc);
  if (formatErr) throw new Error(formatErr);

  const res = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(ifsc)}`);
  if (res.status === 404) throw new Error("IFSC not found in RBI records. Check the code and try again.");
  if (!res.ok) throw new Error("Could not verify IFSC right now. Check your connection and retry.");

  const d = await res.json();
  return {
    bank: d.BANK || "",
    branch: d.BRANCH || "",
    city: d.CITY || d.CENTRE || "",
    state: d.STATE || "",
    address: d.ADDRESS || "",
    ifsc: d.IFSC || ifsc,
    upi: Boolean(d.UPI),
    imps: Boolean(d.IMPS),
    neft: Boolean(d.NEFT),
  };
}

export function fieldValidators(form) {
  return {
    in_name: () => validateName(form.in_name?.value),
    in_acc: () => validateAccount(form.in_acc?.value),
    in_acc2: () => validateAccountConfirm(form.in_acc?.value, form.in_acc2?.value),
    in_ifsc: () => validateIfscFormat(form.in_ifsc?.value),
    in_vpa: () => validateVpa(form.in_vpa?.value),
    in_amt: () => validateAmount(form.in_amt?.value),
    in_note: () => validateNote(form.in_note?.value),
  };
}
