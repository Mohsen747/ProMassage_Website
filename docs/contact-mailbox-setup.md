# Contact mailbox: inbound email setup

`/admin/messages` is a small mailbox. Admin replies go out with the Reply-To
`reply+<token>@reply.promassages.ca`. When the customer answers, Resend
receives the email on that subdomain and calls our webhook. The answer then
appears in the same conversation, and a copy is forwarded to
`promassageac@gmail.com`.

Until the steps below are done, everything else works: replies use
`promassageac@gmail.com` as Reply-To, and customer answers only reach Gmail.

## 1. DNS and Resend (one time)

1. In Resend → **Domains**, add `reply.promassages.ca` and turn on **Receiving**.
2. At the DNS provider, add the records Resend shows for that subdomain:
   - `MX` with host `reply`, the value from the Resend dashboard, and priority `10`
   - any DKIM/SPF records Resend asks for on `reply`

   The MX records of `promassages.ca` itself are **not** touched.
3. Click **Verify** in Resend and wait until the domain shows Verified.
4. In Resend → **Webhooks**, add an endpoint:
   - URL: `https://www.promassages.ca/api/email/inbound` (with `www`, so the
     request does not hit a redirect)
   - Event: `email.received`
   - Copy the **signing secret**.

## 2. Environment variables (Vercel: Preview and Production)

| Variable | Value |
|---|---|
| `RESEND_WEBHOOK_SECRET` | the webhook signing secret |
| `INBOUND_REPLY_DOMAIN` | `reply.promassages.ca` |
| `RESEND_API_KEY` | must be a **Full access** key; a sending-only key cannot read received emails |
| `EMAIL_FROM` | an address on a domain verified in Resend (also used as the From of forwarded copies) |

Add the two new variables to `.env.example` as well (names only).

If `RESEND_WEBHOOK_SECRET` or `INBOUND_REPLY_DOMAIN` is missing, the webhook
answers `503`, and Resend retries later.

## 3. Database

Apply migration `20261222140000_add_contact_mailbox` **before** deploying this
code. It is additive only:
- three nullable columns on `ContactMessage`
- two new tables
- a `replyToken` backfill

The live code keeps working after it runs.

## 4. Check it works

1. Reply to a test message from `/admin/messages`, sending to your own address.
2. Reply to that email from your mail app.
3. Within a few seconds the conversation should show your answer and the red
   badge should come back. A copy should also arrive in `promassageac@gmail.com`.
4. In Resend → Webhooks → the endpoint, deliveries should show `200`. A `401`
   means a wrong secret; a `503` means a missing env variable.
