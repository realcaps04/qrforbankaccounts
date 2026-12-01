# QR for Bank Ac

India-only bank-account QR generator. Enter Account Number + IFSC and get a QR that GPay, PhonePe, Paytm, BHIM and bank apps open as a payment straight into the account. Static, client-side, ready for Vercel.

Format used: NPCI `ACCOUNT@IFSC.ifsc.npci`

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
