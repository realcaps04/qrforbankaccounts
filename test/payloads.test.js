import assert from "node:assert/strict";
import { test } from "node:test";
import { buildIndia, buildUpiPayUri } from "../src/payloads.js";
import {
  validateName,
  validateAccount,
  normalizeBankName,
  validateIfscFormat,
  lookupIfsc,
} from "../src/validate.js";

test("payment URI is NPCI bank-account format with exact pn", () => {
  assert.equal(
    buildUpiPayUri({
      pa: "13335500010785@FDRL0001333.ifsc.npci",
      pn: "SAJI KURIAN",
    }),
    "upi://pay?pa=13335500010785@FDRL0001333.ifsc.npci&pn=SAJI%20KURIAN&cu=INR"
  );
});

test("name is normalized to bank-style uppercase", () => {
  assert.equal(normalizeBankName("SAJI kurian"), "SAJI KURIAN");
  assert.equal(validateName("SAJI kurian"), null);
});

test("India payload for Federal Bank", () => {
  const { payload, pa, bankName } = buildIndia({
    in_name: "SAJI kurian",
    in_acc: "13335500010785",
    in_acc2: "13335500010785",
    in_ifsc: "FDRL0001333",
  });
  assert.equal(pa, "13335500010785@FDRL0001333.ifsc.npci");
  assert.equal(bankName, "SAJI KURIAN");
  assert.equal(
    payload,
    "upi://pay?pa=13335500010785@FDRL0001333.ifsc.npci&pn=SAJI%20KURIAN&cu=INR"
  );
  assert.doesNotMatch(payload, /mc=/);
});

test("field validators", () => {
  assert.match(validateName("A"), /at least 2/);
  assert.match(validateAccount("000000000"), /zeros/);
  assert.match(validateIfscFormat("SBIN1001234"), /11 characters/);
});

test("IFSC lookup Federal Bank", async () => {
  const info = await lookupIfsc("FDRL0001333");
  assert.match(info.bank, /Federal/i);
});
