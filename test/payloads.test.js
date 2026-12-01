import assert from "node:assert/strict";
import { test } from "node:test";
import { buildIndia } from "../src/payloads.js";

test("India payload uses NPCI account@IFSC format", () => {
  const { payload } = buildIndia({
    in_name: "Ramesh Kumar",
    in_acc: "123456789012",
    in_acc2: "123456789012",
    in_ifsc: "sbin0001234",
    in_amt: "250",
    in_note: "Invoice 12",
  });
  assert.equal(
    payload,
    "upi://pay?pa=123456789012@SBIN0001234.ifsc.npci&pn=Ramesh%20Kumar&am=250.00&cu=INR&tn=Invoice%2012"
  );
});

test("India rejects bad IFSC and mismatched account", () => {
  assert.throws(
    () =>
      buildIndia({
        in_name: "A",
        in_acc: "123456789",
        in_acc2: "123456780",
        in_ifsc: "SBIN1001234",
      }),
    (e) => e.messages.length === 2
  );
});
