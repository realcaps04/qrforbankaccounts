import QRCode from "qrcode";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { buildIndia } from "../src/payloads.js";

for (const r of [
  buildIndia({
    in_name: "Ramesh Kumar",
    in_acc: "123456789012",
    in_acc2: "123456789012",
    in_ifsc: "SBIN0001234",
    in_amt: "1",
  }),
  buildIndia({
    in_name: "Ramesh Kumar",
    in_acc: "123456789012",
    in_acc2: "123456789012",
    in_ifsc: "SBIN0001234",
    in_vpa: "ramesh@okaxis",
  }),
]) {
  const png = PNG.sync.read(
    await QRCode.toBuffer(r.payload, { errorCorrectionLevel: r.ecl, margin: 4, width: 600 })
  );
  const out = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  console.log(out.data === r.payload ? "ROUNDTRIP OK" : "MISMATCH", JSON.stringify(out.data));
}
