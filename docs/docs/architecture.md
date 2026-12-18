# Architecture — CSU Lost & Found (IT 109)

## Chosen architecture
Monolithic React + Vite single-page app with a Service Layer; Supabase as backend.

## Diagram
[ React UI: pages/components ]
        │
        ▼
[ Service Layer: src/services ]
  rest.js     → items CRUD, claims, item_contacts, storage uploads
  rpc.js      → get_stats()
  graphql.js  → itemsCollection query
  chat.js     → messages + chat-images storage
        │
        ▼
[ Supabase Backend ]
  Auth (JWT) | PostgREST | GraphQL | Storage | Realtime | Edge Functions
        │
        ▼
[ PostgreSQL ]
  tables: items, claims, item_contacts, messages, notifications
  RLS policies + triggers (notify_claim, notify_message,
  prevent_duplicate_item_report, sync_approved_claim)
        │
        └─ Database Webhooks on items/claims INSERT
                  ▼
           Edge Function on-new-record
                  ▼
             Resend Email API

## Why this choice
A campus Lost & Found needs close coupling between auth, records, images, chat and email.
A monolith with a service layer is easy to deploy, one codebase, clear boundaries.
Services centralize integrations and keep UI free of direct DB calls.

## Trade-off accepted
Simplicity and fast iteration over independent scaling/isolation of microservices.

## Security measures
- Supabase Auth (JWT, expiry, logout).
- RLS on items, claims, item_contacts, messages, notifications.
- `.env` gitignored; `.env.example` placeholders; server keys in Edge secrets.
- DB CHECK constraints; parameterized PostgREST; React output escaping;
  Storage MIME/size limits (images only, 5 MB).
- Webhook requires `x-webhook-secret`, rejects bad calls with 401.
- Friendly errors; raw errors only in logs; `npm audit` clean.