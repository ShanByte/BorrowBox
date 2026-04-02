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
