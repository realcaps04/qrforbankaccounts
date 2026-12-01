import assert from "node:assert/strict";
import { test } from "node:test";
import { buildIndia, buildUpiPayUri } from "../src/payloads.js";
import {
  validateName,
  validateAccount,
  validateAccountConfirm,
  validateIfscFormat,
  validateVpa,
  validateAmount,
  lookupIfsc,
} from "../src/validate.js";

test("UPI URI includes mc/mode and encoded payee name", () => {
  const uri = buildUpiPayUri({
    pa: "123456789012@SBIN0001234.ifsc.npci",
    pn: "Ramesh Kumar",
    am: "250.00",
    tn: "Invoice 12",
  });
  assert.equal(
    uri,
    "upi://pay?pa=123456789012@SBIN0001234.ifsc.npci&pn=Ramesh%20Kumar&mc=0000&mode=01&purpose=00&am=250.00&mam=0&cu=INR&tn=Invoice%2012"
  );
});

test("India payload uses NPCI account@IFSC format", () => {
  const { payload, usedVpa } = buildIndia({
    in_name: "Ramesh Kumar",
    in_acc: "123456789012",
    in_acc2: "123456789012",
    in_ifsc: "sbin0001234",
    in_amt: "250",
    in_note: "Invoice 12",
  });
  assert.equal(usedVpa, false);
  assert.match(payload, /^upi:\/\/pay\?pa=123456789012@SBIN0001234\.ifsc\.npci&/);
  assert.match(payload, /pn=Ramesh%20Kumar/);
  assert.match(payload, /mc=0000/);
  assert.match(payload, /mode=01/);
  assert.match(payload, /cu=INR/);
});

test("UPI ID becomes pa so apps can resolve banking name", () => {
  const { payload, pa, usedVpa } = buildIndia({
    in_name: "Ramesh Kumar",
    in_acc: "123456789012",
    in_acc2: "123456789012",
    in_ifsc: "SBIN0001234",
    in_vpa: "ramesh@okaxis",
  });
  assert.equal(usedVpa, true);
  assert.equal(pa, "ramesh@okaxis");
  assert.match(payload, /^upi:\/\/pay\?pa=ramesh@okaxis&/);
  assert.match(payload, /pn=Ramesh%20Kumar/);
});

test("field validators catch weak payee inputs", () => {
  assert.match(validateName("A"), /at least 2/);
  assert.match(validateName("12"), /2 letters/);
  assert.match(validateAccount("000000000"), /zeros/);
  assert.match(validateAccount("111111111"), /same/);
  assert.match(validateAccount("12345"), /too short/);
  assert.match(validateAccountConfirm("123456789", "123456780"), /do not match/);
  assert.match(validateIfscFormat("SBIN1001234"), /11 characters/);
  assert.match(validateAmount("0.5"), /between/);
  assert.match(validateVpa("not-a-vpa"), /valid UPI ID/);
  assert.equal(validateVpa("ramesh@okaxis"), null);
  assert.equal(validateName("Ramesh Kumar"), null);
  assert.equal(validateAccount("123456789012"), null);
});

test("buildIndia collects per-field errors", () => {
  assert.throws(
    () =>
      buildIndia({
        in_name: "A",
        in_acc: "123456789",
        in_acc2: "123456780",
        in_ifsc: "SBIN1001234",
      }),
    (e) =>
      e.fieldErrors.in_name &&
      e.fieldErrors.in_acc2 &&
      e.fieldErrors.in_ifsc &&
      e.messages.length >= 3
  );
});

test("IFSC lookup returns real bank branch", async () => {
  const info = await lookupIfsc("SBIN0000300");
  assert.equal(info.ifsc, "SBIN0000300");
  assert.match(info.bank, /State Bank/i);
  assert.ok(info.branch);
});

test("verified payee confirmation is required when asked", () => {
  assert.throws(
    () =>
      buildIndia(
        {
          in_name: "Ramesh Kumar",
          in_acc: "123456789012",
          in_acc2: "123456789012",
          in_ifsc: "SBIN0000300",
        },
        {
          requireVerifiedIfsc: true,
          ifscInfo: {
            ifsc: "SBIN0000300",
            bank: "State Bank of India",
            branch: "MUMBAI MAIN",
            upi: true,
            imps: true,
          },
          payeeConfirmed: false,
        }
      ),
    (e) => /Confirm the payee/.test(e.fieldErrors.payee)
  );
});
