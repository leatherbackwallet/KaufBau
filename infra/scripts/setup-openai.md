# OpenAI EU project setup

KaufBau is required to use an OpenAI project hosted in the EU with Zero Data
Retention. This document is the one-time provisioning playbook.

## 1. Create an OpenAI Ireland Ltd. organization

- Sign in at <https://platform.openai.com> with a corporate email tied to the
  KaufBau domain.
- Settings → Organization → set **Legal entity** to "OpenAI Ireland Ltd"
  (required for the European DPA to apply).

## 2. Sign the DPA

- Settings → Data controls → **Data Processing Addendum**. Sign electronically.
- Keep a copy of the executed DPA in the company drive under
  `legal/contracts/openai-dpa.pdf`.

## 3. Request Zero Data Retention

- Submit the ZDR request form referenced in the OpenAI EU residency docs.
- ZDR is **only granted for new API projects** — do not reuse an existing
  project for KaufBau. Create one named exactly `kaufbau-prod` (and
  `kaufbau-staging` for staging).

## 4. Create restricted API keys

- For each project, create a secret key with the **eu-west** region selected.
- Store the keys in **GCP Secret Manager**:

  ```bash
  gcloud secrets create openai-api-key-staging --replication-policy=automatic
  echo -n "sk-..." | gcloud secrets versions add openai-api-key-staging --data-file=-
  ```

- Grant `roles/secretmanager.secretAccessor` to the Cloud Run service
  accounts for `api` and `worker`.

## 5. Configure env vars

In `apps/api/.env` (and `apps/worker/.env` once Phase 3.5 wires AI jobs there):

```
OPENAI_API_KEY=projects/.../secrets/openai-api-key-prod/versions/latest
OPENAI_PROJECT_ID=proj_xxx
OPENAI_BASE_URL=https://api.openai.com/v1
```

Cloud Run resolves the secret reference automatically when the env var value
starts with `projects/`. For local dev, paste the actual `sk-` key into
`apps/api/.env` (never commit it).

## 6. Verify EU residency

Once Phase 3.5 ships:

```bash
curl https://api.openai.com/v1/models \
  -H "Authorization: Bearer $OPENAI_API_KEY" \
  -H "OpenAI-Project: $OPENAI_PROJECT_ID" | jq '.data[0]'
```

In the OpenAI dashboard, the **Usage** tab should show "Region: EU" for every
recorded call.
