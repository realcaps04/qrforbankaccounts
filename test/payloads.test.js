import assert from "node:assert/strict";
import { test } from "node:test";
import { buildIndia, buildUpiPayUri } from "../src/payloads.js";
import {
  validateName,
  validateAccount,
  validateAccountConfirm,
  validateIfscFormat,
  validateAmount,
  lookupIfsc,
} from "../src/validate.js";

test("bank-account URI is minimal account@IFSC", () => {
  assert.equal(
    buildUpiPayUri({ pa: "123456789012@SBIN0001234.ifsc.npci" }),
    "upi://pay?pa=123456789012@SBIN0001234.ifsc.npci&cu=INR"
  );
});

test("India payload uses NPCI account@IFSC with no pn", () => {
  const { payload, pa } = buildIndia({
    in_name: "Ramesh Kumar",
    in_acc: "123456789012",
    in_acc2: "123456789012",
    in_ifsc: "sbin0001234",
    in_amt: "250",
    in_note: "Invoice 12",
  });
  assert.equal(pa, "123456789012@SBIN0001234.ifsc.npci");
  assert.equal(
    payload,
    "upi://pay?pa=123456789012@SBIN0001234.ifsc.npci&am=250.00&cu=INR&tn=Invoice%2012"
  );
  assert.doesNotMatch(payload, /pn=/);
  assert.doesNotMatch(payload, /mc=/);
});

test("field validators catch weak inputs", () => {
  assert.match(validateName("A"), /at least 2/);
  assert.match(validateAccount("000000000"), /zeros/);
  assert.match(validateAccountConfirm("123456789", "123456780"), /do not match/);
  assert.match(validateIfscFormat("SBIN1001234"), /11 characters/);
  assert.match(validateAmount("0.5"), /between/);
});

test("IFSC lookup returns real bank branch", async () => {
  const info = await lookupIfsc("SBIN0000300");
  assert.equal(info.ifsc, "SBIN0000300");
  assert.match(info.bank, /State Bank/i);
});

test("payee confirmation required when generating", () => {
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
