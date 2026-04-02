# Borrow Box Web

Monorepo for the Borrow Box web platform.

## Setup

1. Install backend dependencies:
   - `cd backend`
   - `npm install`
2. Install frontend dependencies:
   - `cd ../frontend`
   - `npm install`

## Run Development

1. Start backend:
   - `cd backend`
   - `npm run dev`
2. Start frontend:
   - `cd ../frontend`
   - `npm run dev`

## Demo Seed Data

BorrowBox keeps demo data seeding as an explicit local/dev step.

- Seed demo data manually:
  - `cd backend`
  - `npm run db:seed`
- Backfill older KYC rows that were stored before protection was added:
  - `cd backend`
  - `npm run db:backfill:kyc`
- Backfill seeded marketplace tool images with the live Unsplash URLs:
  - `cd backend`
  - `npm run db:backfill:tool-images`
- The Render production blueprint does not seed demo accounts by default.

## Deploy On Render

BorrowBox includes a root-level `render.yaml` for a single-origin Render deployment.

1. Push this repo to GitHub.
2. In Render, choose `New -> Blueprint`.
3. Select this repository and approve the resources in `render.yaml`.
4. Provide optional secret values such as Razorpay, SMTP, Twilio, and Google Maps when prompted.

The Blueprint creates:
- one free web service that serves the backend and built frontend from the same Render URL
- one free Postgres database
- one free Key Value instance for Redis-compatible storage

Future pushes to GitHub automatically redeploy the web service.

## Supabase Media Storage

BorrowBox stores owner listing images and demo videos in Supabase Storage.

Create these buckets in your Supabase project:
- `tool-images`
- `tool-videos`

Recommended bucket visibility:
- `tool-images`: public
- `tool-videos`: public

Set these backend environment variables locally and on Render:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `SUPABASE_STORAGE_BUCKET_TOOL_IMAGES`
- `SUPABASE_STORAGE_BUCKET_TOOL_VIDEOS`
- `UNSPLASH_ACCESS_KEY`

Current demo-video requirements:
- accepted formats: `MP4`, `MOV`
- max file size: `50 MB`
- max duration: `60 seconds`

Important:
- owner listings now require a demo video before submission or update
- renter/public tool pages show the video before the image gallery when available
- owner listings without uploaded images can use an automatic Unsplash suggestion
