# Smart Billing & Retail POS Website (`smartbillinginvoice.in`)

## Required Netlify Environment Variables
Set these under **Site settings → Environment variables**:
- `PADDLE_CLIENT_TOKEN` (`live_...` or `test_...` for sandbox)
- `PADDLE_API_KEY` (`pdl_live_apikey_...` or `pdl_sdbx_apikey_...`)
- `PADDLE_WEBHOOK_SECRET` (`pdl_ntfset_...`)
- `RESEND_API_KEY` (`re_...`)
- `RESEND_FROM_EMAIL` (e.g., `Smart Billing <license@smartbillinginvoice.in>`)
- `OWNER_ALERT_EMAIL` (owner fallback & BCC alert inbox)
- `SB_SEAL_DOMAIN_SALT` (SB4 seal domain salt)
- `SB_MASTER_PEPPER` (SB4 master pepper)

## Optional Environment Variables
- `PADDLE_ENV` (leave unset for live; set to `sandbox` for sandbox testing)
- `PADDLE_MONTHLY_PRICE_ID` / `PADDLE_YEARLY_PRICE_ID`

## Local Function Tests
```bash
node test-batch1.js
```
