# Later With Docker

These follow-ups are still important, but they are best done once a machine can run the full local stack with Postgres/PostGIS, Redis, and the app together.

## Must do later

- Move uploaded KYC/tool images from local disk storage to object storage and verify upload URLs in a production-like environment.
- Upgrade location search from app-layer Haversine filtering to PostGIS-backed querying and sorting.
- Run end-to-end verification for order creation, payment initiation/verification, delivery updates, websockets, Redis-backed queues, and admin moderation flows.

## Nice to verify later

- Load-test public tool search and map views once PostGIS search is in place.
- Recheck delivery dispatch and live presence behavior with multiple delivery-agent sessions connected at once.
