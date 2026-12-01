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

test("bank-account URI includes pa, pn, cu", () => {
  assert.equal(
    buildUpiPayUri({
      pa: "13335500010785@FDRL0001333.ifsc.npci",
      pn: "SAJI kurian",
    }),
    "upi://pay?pa=13335500010785@FDRL0001333.ifsc.npci&pn=SAJI%20kurian&cu=INR"
  );
});

test("India payload for Federal Bank test account", () => {
  const { payload, pa } = buildIndia({
    in_name: "SAJI kurian",
    in_acc: "13335500010785",
    in_acc2: "13335500010785",
    in_ifsc: "FDRL0001333",
  });
  assert.equal(pa, "13335500010785@FDRL0001333.ifsc.npci");
  assert.equal(
    payload,
    "upi://pay?pa=13335500010785@FDRL0001333.ifsc.npci&pn=SAJI%20kurian&cu=INR"
  );
  assert.doesNotMatch(payload, /mc=/);
});

test("field validators catch weak inputs", () => {
  assert.match(validateName("A"), /at least 2/);
  assert.match(validateAccount("000000000"), /zeros/);
  assert.match(validateAccountConfirm("123456789", "123456780"), /do not match/);
  assert.match(validateIfscFormat("SBIN1001234"), /11 characters/);
  assert.match(validateAmount("0.5"), /between/);
});

test("IFSC lookup returns Federal Bank branch", async () => {
  const info = await lookupIfsc("FDRL0001333");
  assert.equal(info.ifsc, "FDRL0001333");
  assert.match(info.bank, /Federal/i);
});
