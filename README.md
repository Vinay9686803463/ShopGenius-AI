# ShopGenius AI

ShopGenius AI is a responsive Indian ecommerce storefront and admin dashboard. This repository currently includes a functional demo storefront, a MongoDB/Express API foundation, a Gemini grounded shopping endpoint, and Razorpay test-mode server endpoints. The UI is labelled as demo where it uses illustrative values. No reference screenshots or original product photography were present in the supplied repository, so product artwork in the storefront is drawn with CSS and is not a reproduction of the reference images.

## Features

- Responsive product catalogue with search, category and price filters, sorting, wishlist state, product details, cart, and newsletter interaction.
- Shopping concierge UI that calls the backend `/api/ai/chat` endpoint. The server filters actual active MongoDB products and only returns validated catalogue documents as recommendations. Gemini generates the conversational answer when configured; without a key the API says so and returns catalogue matches.
- Dark admin dashboard design. The visible sample metrics are explicitly marked illustrative; authenticated admin APIs aggregate actual database records.
- INR pricing in the UI. Backend product and order prices are stored as integer paise.
- Backend schemas for users, products, categories, carts, orders, payments, reviews, wishlists, coupons, addresses, conversations, and inventory.
- JWT-backed customer/admin authentication with HTTP-only cookies, role checks, API rate limits, password hashing, and ownership filters on customer orders.
- Razorpay order creation and HMAC signature verification endpoints. Razorpay credentials are required to complete checkout.

## Stack and structure

- Frontend: React 19, Vite, lucide-react, CSS.
- Backend: Node.js, Express, Mongoose, MongoDB, Gemini REST API, Razorpay Node SDK.

```text
frontend/src/components/   reusable storefront, filters, cards, concierge
frontend/src/data/         clearly illustrative catalogue
backend/src/config/        MongoDB connection
backend/src/models/        Mongoose schemas
backend/src/middleware/    authentication and authorization
backend/src/routes/        REST APIs
backend/src/services/      Gemini and catalogue grounding
backend/src/seed.js        demo catalogue seeder
```

## Requirements

- Node.js 20.19+ or 22.12+ (required by the current Vite release)
- MongoDB 6+ (local or hosted)
- Optional Gemini API key
- Optional Razorpay test key ID, key secret, and webhook secret

## Setup

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Vite serves the storefront at `http://localhost:5173`. Set `VITE_API_URL` to change the API base URL; the default is `http://localhost:5000/api`.

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with MongoDB URI and a long random JWT_SECRET.
npm run dev
```

The API listens on port 5000 by default. `CLIENT_URL` must match the frontend origin for cookie authentication. `GET /api/health` checks that the server process is responding; MongoDB must be available for the server to start.

Seed the explicitly demo-only catalogue and optional admin account:

```bash
cd backend
npm run seed
```

Set `ADMIN_EMAIL` and a unique `ADMIN_PASSWORD` in `.env` before seeding to create an administrator. The seeder does not overwrite an existing account. Use test credentials only in a local environment.

## Environment variables

See [backend/.env.example](backend/.env.example). Required to start the API: `MONGODB_URI`, `JWT_SECRET`. Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL` for AI-generated concierge responses. Without the key, the API reports that AI is not configured and still returns matching database products. Set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` for payment order creation, and `RAZORPAY_WEBHOOK_SECRET` for webhook signature validation. No credentials are committed.

## API overview

All endpoints use the `/api` prefix and return JSON.

| Area | Routes |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` |
| Products | `GET /products`, `GET /products/:id`, admin `POST/PUT/DELETE /products` |
| Cart | `GET/POST /cart`, `PUT/DELETE /cart/:itemId` |
| Orders | `POST /orders`, `GET /orders`, `GET /orders/:id`, admin `PUT /orders/:id/status` |
| AI | `POST /ai/chat`, authenticated `GET /ai/conversations`, `GET /ai/conversations/:id` |
| Admin | `GET /admin/dashboard`, `/admin/analytics`, `/admin/inventory`, `/admin/customers` |
| Payments | `POST /payments/create-order`, `POST /payments/verify`, `POST /payments/webhook` |

Authentication uses an HTTP-only SameSite cookie. Admin endpoints require the `admin` role. Customer order reads are filtered by authenticated user ID. AI input is capped at 1,000 characters and rate-limited. The payment verification route checks the server-side HMAC signature and uses constant-time comparison. Use HTTPS and configure Razorpay webhooks in production.

## Current implementation boundaries

The storefront in the current build is client-side and uses the six illustrative products in `frontend/src/data/products.js`; cart and wishlist state persist in that browser's local storage. The backend APIs and data model are provided separately and are not yet wired to frontend login, server-side cart sync, checkout UI, image upload, or admin CRUD screens. Checkout remains a demo state until Razorpay keys and a customer checkout flow are configured. The AI service uses Gemini from the backend only and grounds product recommendations in MongoDB records. Do not treat seeded product or dashboard values as live business data.

## Build and checks

```bash
cd frontend
npm run build
npm run lint
```

Start the API with `cd backend && npm run dev` after configuring MongoDB. A real API integration check also requires a running MongoDB instance and `.env` credentials.

## Deployment notes

Build the frontend with `npm run build` in `frontend` and serve `frontend/dist` from a static host. Run the backend as a Node service with environment variables supplied by the deployment platform, a private MongoDB connection, and `CLIENT_URL` set to the public storefront origin. Configure Razorpay webhooks to `/api/payments/webhook`. Use HTTPS, rotate secrets, set restrictive database/network access, and configure production CORS before accepting payments.
