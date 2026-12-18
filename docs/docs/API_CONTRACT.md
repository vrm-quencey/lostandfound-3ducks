# API Contract — CSU Lost & Found

All frontend calls use Supabase HTTPS with publishable key + user JWT.

## REST (PostgREST)
### items
- GET /rest/v1/items?select=*&order=created_at.desc → 200 array
- POST /rest/v1/items { title, description, status, category, location, date_occurred, image_url, user_id, verification_question } → 201 row
- PATCH /rest/v1/items?id=eq.<id> { ...updates } → 200 array (or [] if RLS blocks)
- DELETE /rest/v1/items?id=eq.<id> → 204 or 200 []

### claims
- POST /rest/v1/claims { item_id, claimant_id, verification_answer, proof_image_path } → 201
- PATCH /rest/v1/claims?id=eq.<id> { status: "approved"|"rejected" } → 200
- GET /rest/v1/claims?item_id=eq.<id>&order=created_at.desc

### item_contacts
- POST /rest/v1/item_contacts { item_id, contact_info }
- GET /rest/v1/item_contacts?item_id=eq.<id> (RLS: owner/claimant only)

### messages
- GET /rest/v1/messages?item_id=eq.<id>&order=created_at.asc
- POST /rest/v1/messages { item_id, sender_id, receiver_id, content, image_path? }

### notifications
- GET /rest/v1/notifications?user_id=eq.<uid>&order=created_at.desc
- PATCH /rest/v1/notifications?id=eq.<id> { read_at: now() }

## RPC
- supabase.rpc('get_stats') → { "total_items": N, "open_items": N, "returned_items": N, "pending_claims": N }

## GraphQL
- POST /graphql/v1
- Query: `query { itemsCollection(first: 5) { edges { node { id title status } } } }`
- Response: `{ "data": { "itemsCollection": { "edges": [ { "node": { ... } } ] } } }`

## Webhooks
- Trigger: Database Webhook on INSERT items or claims
- POST /functions/v1/on-new-record
- Header: x-webhook-secret: <secret>, Content-Type: application/json
- Body: { "type":"INSERT","schema":"public","table":"items"|"claims","record":{...} }
- Response: 200 { "sent": 1 } | 401 unauthorized

## Third-party (Resend)
- Called inside Edge Function: POST https://api.resend.com/emails
- Auth: Bearer RESEND_API_KEY (Supabase secret)
- Sends: item alert / claim alert to verified Resend account email (demo filter)