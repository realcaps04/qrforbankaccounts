import QRCode from "qrcode";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { buildIndia } from "../src/payloads.js";

const r = buildIndia({
  in_name: "SAJI kurian",
  in_acc: "13335500010785",
  in_acc2: "13335500010785",
  in_ifsc: "FDRL0001333",
});
const png = PNG.sync.read(
  await QRCode.toBuffer(r.payload, { errorCorrectionLevel: r.ecl, margin: 4, width: 600 })
);
const out = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
console.log(out.data === r.payload ? "ROUNDTRIP OK" : "MISMATCH", JSON.stringify(out.data));
