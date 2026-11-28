# ShopGenius AI

ShopGenius AI is a responsive Indian ecommerce storefront and admin dashboard. This repository currently includes a functional demo storefront, a MongoDB/Express API foundation, a Gemini grounded shopping endpoint, and Razorpay test-mode server endpoints. The UI is labelled as demo where it uses illustrative values. No reference screenshots or original product photography were present in the supplied repository, so product artwork in the storefront is drawn with CSS and is not a reproduction of the reference images.

## Features

- Responsive product catalogue with search, category and price filters, sorting, wishlist state, product details, cart, and newsletter interaction.
- Shopping concierge UI that calls the backend `/api/ai/chat` endpoint. The server filters actual active MongoDB products and only returns validated catalogue documents as recommendations. Gemini generates the conversational answer when configured; without a key the API says so and returns catalogue matches.
- Dark admin dashboard design. The visible sample metrics are explicitly marked illustrative; authenticated admin APIs aggregate actual database records.
- INR pricing in the UI. Backend product and order prices are stored as integer paise.
- Backend schemas for users, products, categories, carts, orders, payments, reviews, wishlists, coupons, addresses, conversations, and inventory.
- JWT-backed customer/admin authentication with HTTP-only cookies, role checks, API rate limits, password hashing, and ownership filters on customer orders.
- Customer registration, login, profile editing, saved delivery addresses, order history, and eligible order cancellation.
- Guest cart merge after sign-in and authenticated MongoDB cart updates with live server-side stock checks.
- INR checkout with server-calculated totals, coupon validation, shipping, COD, and Razorpay signature verification.
- Live admin screens for products, categories, inventory, orders, and customer records; Cloudinary image upload support.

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
- Optional Cloudinary cloud name, API key, and API secret for admin image uploads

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
# Edit .env with MongoDB URI and a random JWT_SECRET of at least 32 characters.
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

See [backend/.env.example](backend/.env.example). Required to start the API: `MONGODB_URI`, `JWT_SECRET`. Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL` for AI-generated concierge responses. Set Razorpay test credentials for online payments. Set all three Cloudinary credentials for product image uploads. No credentials are committed.

## API overview

All endpoints use the `/api` prefix and return JSON.

| Area | Routes |
|---|---|
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET/PUT /auth/me` |
| Products | `GET /products`, `GET /products/:id`, admin `POST/PUT/DELETE /products` |
| Categories | `GET /categories`, admin `POST/PUT/DELETE /admin/categories` |
| Cart | `GET/POST /cart`, `POST /cart/merge`, `PUT/DELETE /cart/:itemId` |
| Delivery | Authenticated `GET/POST /addresses`, `DELETE /addresses/:id` |
| Coupons | Authenticated `POST /coupons/validate` |
| Orders | `POST /orders`, `GET /orders`, `GET /orders/:id`, `POST /orders/:id/cancel`, admin `GET /admin/orders`, `PUT /orders/:id/status` |
| AI | `POST /ai/chat`, authenticated `GET /ai/conversations`, `GET /ai/conversations/:id` |
| Admin | `GET /admin/dashboard`, `/admin/analytics`, `/admin/inventory`, `/admin/orders`, `/admin/customers`, `PUT /admin/inventory/:productId`, `POST /admin/uploads` |
| Payments | `POST /payments/create-order`, `POST /payments/verify`, `POST /payments/webhook` |
| Newsletter | `POST /newsletter` |

Authentication uses an HTTP-only SameSite cookie. Admin endpoints require the `admin` role. Customer order reads are filtered by authenticated user ID. AI input is capped at 1,000 characters and rate-limited. The payment verification route checks the server-side HMAC signature and uses constant-time comparison. Use HTTPS and configure Razorpay webhooks in production.

## Demo data and external services

When the database contains no active catalogue records, the storefront falls back to six illustrative local products and keeps the guest cart in local storage. Seed MongoDB to use actual catalogue records. During sign-in, recognized guest items merge into the account cart; unavailable or unmatched lines remain in the browser cart. COD does not require a payment provider. Razorpay online checkout requires test credentials. Cloudinary credentials enable uploads; without them the admin UI displays the API error. AI responses need a Gemini API key. Never treat the demo seed catalogue as live inventory.

## Build and checks

```bash
cd frontend
npm run build
npm run lint
```

Backend validation, cart quantity, INR total, and Razorpay signature unit tests use Node's built-in runner:

```bash
cd backend
npm test
```

Start the API with `cd backend && npm run dev` after configuring MongoDB. Auth/cart/order/payment HTTP integration checks require installed backend dependencies, a running MongoDB instance, and the relevant credentials. The signature and totals unit tests do not need external services.

## Deployment notes

Build the frontend with `npm run build` in `frontend` and serve `frontend/dist` from a static host. Run the backend as a Node service with environment variables supplied by the deployment platform, a private MongoDB connection, and `CLIENT_URL` set to the public storefront origin. Configure Razorpay webhooks to `/api/payments/webhook`. Use HTTPS, rotate secrets, set restrictive database/network access, and configure production CORS before accepting payments.


## Email notifications

Transactional emails use Nodemailer with SMTP. Configure in `backend/.env`:

```
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=
EMAIL_FROM_NAME=ShopGenius AI
EMAIL_NOTIFICATIONS_ENABLED=false
```

Set `EMAIL_NOTIFICATIONS_ENABLED=true` after configuring SMTP. If SMTP is not configured, the app continues to work and notifications are recorded as pending/failed without exposing secrets.
