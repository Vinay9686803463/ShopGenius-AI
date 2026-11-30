  # 🛍️ ShopGenius AI

### AI-Powered E-Commerce Platform | MERN Stack | Smart Shopping Experience
## 📌 About the Project

ShopGenius AI is a modern, responsive e-commerce platform built using the MERN stack (MongoDB, Express.js, React, and Node.js).

The platform provides separate experiences for customers and administrators. Customers can explore products, manage their shopping carts, place orders, track purchases, and receive AI-powered shopping recommendations.

Administrators can manage products, categories, inventory, orders, and customer records through a dedicated dashboard.

The platform integrates Google Gemini for AI-powered shopping assistance, Cloudinary for product image management, and Razorpay for online payment processing.

## ✨ Features

### 🛍️ Customer Shopping Experience
- Responsive e-commerce storefront.
- Browse products by category.
- Product search and filtering.
- Price range filtering and sorting.
- Product details and ratings.
- Shopping cart management.
- Wishlist functionality.
- Customer registration and login.
- Customer profile management.
- Saved delivery addresses.
- Order history and order tracking.
- Eligible order cancellation.
- Cash on Delivery (COD) checkout.
- Razorpay test-mode payment integration.

### 🤖 AI Shopping Assistant
- AI-powered shopping concierge using Google Gemini.
- Natural-language product search.
- Intelligent product recommendations.
- Recommendations based on actual active products.
- Catalogue-grounded AI responses.
- Graceful fallback when Gemini is unavailable or not configured.

### 🏢 Admin Dashboard
- Dedicated administrator portal.
- Admin dashboard and overview.
- Product creation and management.
- Category management.
- Inventory management.
- Order management.
- Order status updates.
- Customer record management.
- Dashboard analytics.
- Product image uploads using Cloudinary.

### 📦 Order & Cart Management
- Persistent customer shopping carts.
- Guest cart support.
- Guest cart merging after sign-in.
- Live server-side stock validation.
- Secure checkout.
- Server-calculated order totals.
- Coupon validation.
- Shipping calculations.
- Customer order history.
- Order cancellation for eligible orders.

### 🔐 Authentication & Security
- Separate customer and administrator access.
- Customer registration and login.
- JWT-based authentication.
- HTTP-only cookie authentication.
- Password hashing.
- Role-based authorization.
- Protected administrator APIs.
- Customer-specific order access.
- API rate limiting.
- Payment signature verification.

### 📧 Additional Features
- Newsletter subscription.
- Transactional email notifications.
- SMTP integration using Nodemailer.
- INR currency support.
- MongoDB-backed application data.
- Cloud-based product image storage.

## 🛠️ Technologies Used

### Frontend
- React 19
- React DOM
- JavaScript
- CSS3
- Vite
- Lucide React

### Backend
- Node.js
- Express.js
- Mongoose
- REST API

### Database
- MongoDB
- MongoDB Atlas

### AI Integration
- Google Gemini API
- Gemini-powered shopping assistant
- Catalogue-grounded product recommendations

### Authentication & Security
- JSON Web Tokens (JWT)
- HTTP-only Cookies
- Password Hashing
- Role-Based Access Control

### Payments & Services
- Razorpay
- Cloudinary
- Nodemailer
- SMTP

### Testing & Development
- ESLint
- npm
- Git
- GitHub

### Deployment
- Vercel
- Render
- MongoDB Atlas

## 🏗️ Project Architecture

ShopGenius AI follows a frontend-backend architecture:

1. **Frontend:** React application provides the customer storefront, authentication interfaces, shopping cart, and administrator dashboard.
2. **Backend:** Node.js and Express.js handle API requests, authentication, product management, orders, payments, and AI integrations.
3. **Database:** MongoDB stores users, products, categories, carts, orders, payments, reviews, and other application data.
4. **AI Integration:** Google Gemini generates shopping assistance responses using validated product catalogue information.
5. **Image Storage:** Cloudinary manages product image uploads and storage.
6. **Deployment:** Vercel hosts the frontend, Render hosts the backend, and MongoDB Atlas provides cloud database services.

## 📂 Project Structure

```text
ShopGenius-AI/
│
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── server.js
│   │
│   ├── .env.example
│   ├── package.json
│   └── seed.js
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
│   │
│   ├── package.json
│   └── index.html
│
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/Vinay9686803463/ShopGenius-AI.git
```

### 2. Navigate to the Project

```bash
cd ShopGenius-AI
```

### 3. Backend Setup

```bash
cd backend
npm install
```

Create the environment file:

```bash
cp .env.example .env
```

Configure the required environment variables in the backend `.env` file, including:

- MongoDB connection string.
- JWT secret.
- Frontend origin.
- Gemini API key.
- Cloudinary credentials.
- SMTP credentials.
- Razorpay test credentials, if online payments are enabled.

Start the backend:

```bash
npm run dev
```

The backend runs at:

```text
http://localhost:5000
```

Backend health check:

```text
http://localhost:5000/api/health
```

### 4. Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
```

Configure the frontend `.env` file:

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

### 5. Build Frontend

```bash
npm run lint
npm run build
```

### 6. Backend Testing

```bash
cd backend
npm test
```

## 🗄️ Database

ShopGenius AI uses MongoDB for persistent application data.

MongoDB Atlas provides the hosted database infrastructure.

The backend includes database models for:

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

Database configuration is managed through environment variables.


**Important:** Do not upload `.env` files, database credentials, or API secrets to GitHub. Never run database seed operations against an existing production database without reviewing their effects and creating a backup.

---

## 🚀 Deployment

ShopGenius AI uses Vercel for frontend and backend deployment.

### Frontend Deployment — Vercel

1. Connect the GitHub repository to Vercel.
2. Set the Root Directory to `frontend`.
3. Select Vite as the framework.
4. Configure the build command as `npm run build`.
5. Set the output directory to `dist`.
6. Configure environment variables if required.
7. Deploy the frontend.

### Backend Deployment — Vercel

1. Connect the GitHub repository to a separate Vercel project.
2. Set the Root Directory to `backend`.
3. Use `api/index.js` as the serverless entry point.
4. Configure all required backend environment variables from `backend/.env.example`.
5. Connect MongoDB Atlas.
6. Configure production CORS and cookie settings.
7. Deploy and verify `/api/health`.

### Email Notifications

Set `EMAIL_NOTIFICATIONS_ENABLED=true` after configuring SMTP. If SMTP is not configured, the app continues to work and notifications are recorded as pending/failed without exposing secrets.

<<<<<<< HEAD
### 🌐 Production Considerations

- Keep API keys and application secrets server-side.
- Use HTTPS for production.
- Configure restrictive MongoDB network access.
- Use secure authentication cookies.
- Verify customer and administrator authorization.
- Configure Cloudinary for product image uploads.
- Configure Gemini API credentials for AI responses.
- Configure Razorpay webhooks when online payments are enabled.
- Back up production data before database modifications.

---

## 🌐 Project Links

| Resource | Link |
|---|---|
| 🚀 **Live Demo** | [ShopGenius AI](https://shop-genius-ai-nu.vercel.app/) |
| 💻 **GitHub Repository** | [ShopGenius AI Repository](https://github.com/Vinay9686803463/ShopGenius-AI) |
| ⚙️ **Backend API** | [ShopGenius AI API](https://shopgenius-ai-1.onrender.com/api/health) |

---

## 🎯 Project Goal

The main goal of ShopGenius AI is to create a smart and user-friendly e-commerce platform that combines modern full-stack web development with artificial intelligence.

The project demonstrates practical skills in:

- Full-stack web application development.
- REST API design and development.
- MongoDB database management.
- Authentication and authorization.
- AI integration using Google Gemini.
- Payment gateway integration.
- Cloud-based image management.
- E-commerce and order management.
- Application deployment and configuration.

---

## 👨‍💻 Developer

**Vinay Sollapure**

Engineering Student | Full Stack Web Developer | Tech Enthusiast

- GitHub: [Vinay9686803463](https://github.com/Vinay9686803463)
- Project: [ShopGenius AI](https://github.com/Vinay9686803463/ShopGenius-AI)

---

<p align="center">
  <b>ShopGenius AI – Good Finds, Made Simple. ✨</b>
</p>
=======
## Vercel deployment (audit-approved)

Frontend project:
- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment: `VITE_API_URL` (optional; defaults to same-origin `/api` in production)

Backend project:
- Root directory: `backend`
- Serverless entry: `api/index.js`
- Environment: all backend variables listed in `backend/.env.example`

Frontend `vercel.json` proxies `/api/*` to the backend Vercel deployment. Replace `YOUR_BACKEND_VERCEL_PROJECT` with the backend project URL.
>>>>>>> d45e582 (Configure backend for Vercel serverless deployment)
