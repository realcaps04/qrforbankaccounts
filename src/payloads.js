// India bank-account QR: NPCI ACCOUNT@IFSC.ifsc.npci

class ValidationError extends Error {
  constructor(messages) {
    super(messages.join("\n"));
    this.messages = messages;
  }
}

const clean = (s) => (s ?? "").toString().trim();
const digitsOnly = (s) => clean(s).replace(/[\s-]/g, "");

function parseAmount(raw, errors) {
  const v = clean(raw).replace(/,/g, "");
  if (!v) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(v)) {
    errors.push("Amount must be a number with at most 2 decimals.");
    return null;
  }
  const n = Number(v);
  if (n < 1 || n > 100000) {
    errors.push("Amount must be between ₹1 and ₹1,00,000.");
    return null;
  }
  return n.toFixed(2);
}

export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function buildIndia(f) {
  const errors = [];
  const name = clean(f.in_name).replace(/\s+/g, " ");
  const acc = digitsOnly(f.in_acc);
  const acc2 = digitsOnly(f.in_acc2);
  const ifsc = clean(f.in_ifsc).toUpperCase();
  const note = clean(f.in_note).replace(/\s+/g, " ");

  if (!name) errors.push("Account holder name is required.");
  else if (!/^[A-Za-z0-9 .&'-]+$/.test(name))
    errors.push("Name may only contain letters, digits, spaces and . & ' -");

  if (!/^\d{9,18}$/.test(acc)) errors.push("Account number must be 9–18 digits.");
  else if (acc !== acc2) errors.push("Account numbers do not match.");

  if (!IFSC_RE.test(ifsc))
    errors.push("IFSC must be 11 characters: 4 letters, then 0, then 6 letters/digits (e.g. SBIN0001234).");

  const amount = parseAmount(f.in_amt, errors);
  if (note && !/^[A-Za-z0-9 .,&'#/-]+$/.test(note))
    errors.push("Note may only contain letters, digits, spaces and . , & ' # / -");

  if (errors.length) throw new ValidationError(errors);

  // `pa` is kept unencoded: it only contains [0-9A-Z@.] and several apps reject %40.
  const params = [
    `pa=${acc}@${ifsc}.ifsc.npci`,
    `pn=${encodeURIComponent(name)}`,
  ];
  if (amount) params.push(`am=${amount}`);
  params.push("cu=INR");
  if (note) params.push(`tn=${encodeURIComponent(note)}`);

  return {
    payload: `upi://pay?${params.join("&")}`,
    ecl: "M",
    caption: `${name}\nA/c ${maskAcc(acc)} · ${ifsc}${amount ? `\n₹${amount}` : ""}`,
  };
}

function maskAcc(acc) {
  return acc.length > 4 ? "•".repeat(Math.min(acc.length - 4, 6)) + acc.slice(-4) : acc;
}

export { ValidationError };
