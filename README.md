# 🛍️ ShopGenius AI

### AI-Powered E-Commerce Platform | MERN Stack | Smart Shopping Experience

ShopGenius AI is a modern, responsive e-commerce platform built with the MERN stack. It combines a customer-friendly shopping experience with an administrator dashboard and an AI-powered shopping assistant.

Customers can explore products, manage their shopping carts, place orders, track their purchases and manage their accounts. Administrators can manage products, inventory, orders and customer records through a dedicated dashboard.

The platform integrates MongoDB Atlas for cloud database storage, Gemini for AI-powered shopping assistance and Cloudinary for product image management.

## ✨ Features

### 🛒 Customer Shopping Experience
- Responsive e-commerce storefront.
- Product catalogue with search and category filters.
- Price range filtering and product sorting.
- Product details, ratings and reviews.
- Shopping cart with quantity management.
- Wishlist functionality.
- Customer registration and login.
- Customer profile and delivery address management.
- Order history and order cancellation for eligible orders.
- Checkout with Cash on Delivery (COD).
- Razorpay test-mode payment integration.

### 🤖 AI Shopping Assistant
- AI-powered shopping concierge using Google Gemini.
- Natural-language product search and recommendations.
- Recommendations grounded in actual active products from MongoDB.
- Backend validation of recommended catalogue products.
- Graceful fallback when Gemini is not configured.

### 🔐 Authentication & Security
- Separate customer and administrator access.
- JWT-based authentication using HTTP-only cookies.
- Password hashing.
- Role-based authorization.
- Protected administrator APIs.
- Customer-specific order access.
- API rate limiting and input validation.
- Secure payment signature verification.

### ⚙️ Administrator Dashboard
- Dedicated administrator dashboard.
- Product management.
- Category management.
- Inventory management.
- Order management and status updates.
- Customer record management.
- Dashboard analytics.
- Cloudinary image upload integration.

### 📧 Additional Features
- Newsletter subscription.
- Transactional email notifications through SMTP.
- MongoDB-backed customer carts.
- Guest cart merging after sign-in.
- Server-side stock validation.
- INR currency support.

## 🧰 Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React 19, Vite, JavaScript |
| UI & Icons | CSS, Lucide React |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose, MongoDB Atlas |
| Authentication | JWT, HTTP-only Cookies |
| AI Integration | Google Gemini API |
| Image Storage | Cloudinary |
| Payments | Razorpay |
| Email | Nodemailer, SMTP |
| Version Control | Git, GitHub |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |

## 📂 Project Structure

```text
ShopGenius-AI/
│
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── data/
│   │   ├── pages/
│   │   ├── services/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── server.js
│   ├── .env.example
│   ├── package.json
│   └── seed.js
│
└── README.md
```

## 🚀 Getting Started

Follow these instructions to run ShopGenius AI locally.

### Prerequisites

Install the following:

- Node.js 20.19+ or 22.12+
- npm
- MongoDB local installation or MongoDB Atlas account
- Git

Optional services:
- Google Gemini API key
- Cloudinary account
- Razorpay test account
- SMTP email credentials

### 1. Clone the Repository

```bash
git clone https://github.com/Vinay9686803463/ShopGenius-AI.git
```

```bash
cd ShopGenius-AI
```

### 2. Backend Setup

```bash
cd backend
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Configure the required environment variables in `backend/.env`.

Example:

```env
NODE_ENV=development
PORT=5000

MONGODB_URI=your_mongodb_connection_string

JWT_SECRET=your_long_random_secret

CLIENT_URL=http://localhost:5173

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=your_gemini_model

CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

EMAIL_NOTIFICATIONS_ENABLED=false

SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
EMAIL_FROM=
EMAIL_FROM_NAME=ShopGenius AI

ENABLE_ONLINE_PAYMENTS=false
```

Use the exact environment variable names supported by `backend/.env.example` and your backend implementation. Add Razorpay configuration only when enabling online payments.

Start the backend:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

### 3. Frontend Setup

Open another terminal:

```bash
cd ShopGenius-AI/frontend
npm install
```

Create a frontend `.env` file if required:

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Open the application:

```text
http://localhost:5173
```

## 🗄️ Database

ShopGenius AI uses MongoDB and Mongoose for persistent data storage.

The backend includes models for:

- Users
- Products
- Categories
- Shopping carts
- Orders
- Payments
- Reviews
- Wishlists
- Coupons
- Delivery addresses
- AI conversations
- Inventory

Product and order prices are stored as integer paise in the backend and displayed in Indian Rupees (INR) in the frontend.

**Important:** The project includes a database seeder for development. Do not run the seed command against an existing production database. Back up your database before any database migration or modification.

## 🌐 Deployment

The application supports separate frontend and backend deployments.

### Frontend — Vercel

- Framework: Vite
- Root Directory: `frontend`
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment variable:

```env
VITE_API_URL=https://your-backend-domain/api
```

### Backend — Render

- Runtime: Node.js
- Root Directory: `backend`
- Build Command: `npm install`
- Start Command: `npm start`

Configure production environment variables in the Render dashboard.

Important configuration:
- `NODE_ENV=production`
- `MONGODB_URI`
- `JWT_SECRET`
- `CLIENT_URL`
- Gemini, Cloudinary and SMTP credentials when those features are enabled.
- Payment credentials only when online payments are enabled.

Configure MongoDB Atlas network access securely and allow only the required application connections.

Use HTTPS and ensure the frontend origin and backend cookie/CORS settings are configured correctly.

## 🧪 Build & Testing

### Frontend

```bash
cd frontend
npm run lint
npm run build
```

### Backend

```bash
cd backend
npm test
```

Backend integration tests may require a running MongoDB database and configured environment variables.

## 🔒 Security Notes

- Never commit `.env` files or API credentials.
- Keep JWT secrets private and sufficiently random.
- Use HTTPS in production.
- Use restricted MongoDB network access.
- Protect administrator routes with server-side authorization.
- Never expose payment secrets in frontend code.
- Use test payment credentials during development.
- Back up production data before database changes.

## 🎯 Project Goals

ShopGenius AI aims to demonstrate practical full-stack development skills through an integrated e-commerce application featuring:

- Modern React frontend development.
- REST API development using Express.
- MongoDB database integration.
- Authentication and authorization.
- AI-powered application features.
- Payment gateway integration.
- Cloud-based image management.
- Deployment and production configuration.

## 👨‍💻 Developer

**Vinay Sollapure**

Engineering Student | Full Stack Web Developer | Tech Enthusiast

- GitHub: [Vinay9686803463](https://github.com/Vinay9686803463)
- Project Repository: [ShopGenius AI](https://github.com/Vinay9686803463/ShopGenius-AI)

---

<p align="center">
  <b>ShopGenius AI — Good finds, made simple. ✨</b>
</p>
