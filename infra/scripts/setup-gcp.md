# GCP project setup

One-time provisioning for KaufBau on Google Cloud.

## 1. Project + billing

```bash
gcloud projects create kaufbau-prod --name="KaufBau"
gcloud config set project kaufbau-prod
gcloud beta billing projects link kaufbau-prod --billing-account=<your-billing-account>
```

Create a separate `kaufbau-staging` project for staging.

## 2. Enable APIs

```bash
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com \
  storage.googleapis.com \
  redis.googleapis.com \
  cloudscheduler.googleapis.com \
  monitoring.googleapis.com \
  logging.googleapis.com
```

## 3. Cloud Storage buckets

```bash
# Public estate media (CDN-fronted, EXIF stripped server-side).
gcloud storage buckets create gs://kaufbau-public-media \
  --location=europe-west1 --uniform-bucket-level-access

# Quarantine bucket — uploads land here and AV scans before move to public-media.
gcloud storage buckets create gs://kaufbau-public-media-quarantine \
  --location=europe-west1 --uniform-bucket-level-access

# Private documents (Energieausweis, Grundbuch, etc.). Signed URLs only.
gcloud storage buckets create gs://kaufbau-private-docs \
  --location=europe-west1 --uniform-bucket-level-access
gcloud storage buckets update gs://kaufbau-private-docs \
  --no-public-access-prevention=false
```

## 4. Service accounts

```bash
gcloud iam service-accounts create kaufbau-api --display-name="KaufBau API"
gcloud iam service-accounts create kaufbau-worker --display-name="KaufBau Worker"
```

Grant each:

- `roles/secretmanager.secretAccessor`
- `roles/storage.objectAdmin` (scoped to the relevant buckets via per-bucket bindings)
- `roles/redis.editor`

## 5. Secret Manager

Create secrets for every credential the apps consume:

| Secret name                  | Used by     |
| ---------------------------- | ----------- |
| `mongo-uri-prod`             | api, worker |
| `session-secret-prod`        | api         |
| `openai-api-key-prod`        | api, worker |
| `mapbox-secret-token-prod`   | api         |
| `stripe-secret-key-prod`     | api         |
| `stripe-webhook-secret-prod` | api         |
| `gmail-oauth-client-prod`    | api         |
| `gmail-oauth-secret-prod`    | api         |
| `gmail-oauth-refresh-prod`   | api         |

```bash
gcloud secrets create mongo-uri-prod --replication-policy=automatic
echo -n "mongodb+srv://..." | gcloud secrets versions add mongo-uri-prod --data-file=-
```

## 6. Google Workspace SMTP relay

The api sends `noreply@<domain>.de` mail through `smtp-relay.gmail.com:587`.

1. In Google Workspace Admin → Apps → Google Workspace → Gmail → **Routing → SMTP relay service**, add a rule:
   - **Allowed senders**: only addresses in your domain.
   - **Authentication**: require both **TLS** and **SMTP authentication** (preferred) — or
     allow the Cloud Run egress IP via IP-allowlist.
2. Reserve a static egress IP for Cloud Run:
   ```bash
   gcloud compute addresses create kaufbau-egress --region=europe-west1
   ```
3. Attach the static IP to the api Cloud Run service via a Serverless VPC
   Access connector and Cloud NAT.
4. Create the noreply mailbox in Workspace and an OAuth client. Save the
   refresh token to Secret Manager.

Note: port 25 is blocked by GCP. Always use 465 or 587.

## 7. Memorystore (Redis)

```bash
gcloud redis instances create kaufbau-redis \
  --size=1 --region=europe-west1 --tier=basic --redis-version=redis_7_0
```

Connect via the same Serverless VPC connector used for SMTP egress.

## 8. Cloud Run services

Each service deploys with the matching service account and Secret Manager
references baked in. See `infra/scripts/deploy-staging.md` (added in Phase 9).
