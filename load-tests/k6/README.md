# k6 Load Testing Procedure (Staging Only)

**Safety Rule:** Never run load tests against production with real student registrations. Always point `BASE_URL` at a dedicated staging deployment connected to a staging Supabase project, and clean up synthetic rows afterward.

## Prerequisites
- Install k6: <https://k6.io/docs/get-started/installation/>
- Ensure migrations `001` through `005` are applied to the staging Supabase project.
- Create one staging active event and note its UUID (`STAGING_EVENT_ID`) and date (`STAGING_EVENT_DATE`).

## Stepwise Load Tiers

### 100 Concurrent Users
```bash
k6 run \
  -e CONFIRM_STAGING_LOAD_TEST=true \
  -e PROFILE=100 \
  -e BASE_URL=https://staging.your-app.vercel.app \
  -e STAGING_EVENT_ID=<event-uuid> \
  -e STAGING_EVENT_DATE=2026-12-20 \
  -e HOST_BEARER_TOKEN=<staging-host-jwt> \
  load-tests/k6/eventschedular-load.js
```

### 250 / 500 / 1,000 Concurrent Users & Full Stepped Ramp
Replace `PROFILE=100` with `PROFILE=250`, `PROFILE=500`, `PROFILE=1000`, or `PROFILE=ramp` (`100 -> 250 -> 500 -> 1000`).

## Synthetic Data Cleanup (Staging DB)
```sql
DELETE FROM public.registrations
WHERE student_name LIKE 'LoadTest Student %';
```
