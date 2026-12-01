# QR for Bank Ac

India-only **bank account** QR generator (Account Number + IFSC — no UPI ID). Encodes NPCI `ACCOUNT@IFSC.ifsc.npci`. Best with GPay / BHIM; PhonePe / Paytm often block this format. Static, client-side, ready for Vercel.

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # validation tests + QR encode/decode round-trip
```

## Deploy to Vercel

- Push this folder to GitHub, then on vercel.com choose **Add New → Project** and import the repo.
- Or use the CLI: `npm i -g vercel` then `vercel --prod`

Always test a new QR with a ₹1 payment and check the beneficiary name the app shows.
