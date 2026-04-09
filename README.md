# 📦 BorrowBox — Hyperlocal Peer-to-Peer Tool Rental Platform

> **Borrow smart. Live better.**  
> Rent tools from verified neighbours. Earn from tools sitting idle. Doorstep delivery included.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-borrowbox--ft55.onrender.com-0EA5E9?style=for-the-badge)](https://borrowbox-ft55.onrender.com)
[![Made in India](https://img.shields.io/badge/Made%20in-India%20🇮🇳-FF9933?style=for-the-badge)](https://github.com)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

---

## 🌟 What is BorrowBox?

BorrowBox is a **hyperlocal tool rental marketplace** built for the Indian market. Instead of buying an expensive tool you'll use once, you can borrow it from a neighbour for a fraction of the cost. Tool owners earn passive income from equipment sitting idle. Delivery agents earn by connecting owners and renters.

### The Problem We Solve
- **Renters** waste money buying tools they use only once or twice
- **Owners** have thousands of rupees worth of tools collecting dust
- **No platform** connects them locally with secure payments and delivery

### Our Solution
A three-sided marketplace — **Renters, Owners, and Delivery Agents** — all in one platform, with KYC verification, video proof, secure payments, and doorstep delivery.

---

## 🚀 Live Demo

**🌐 Website:** [https://borrowbox-ft55.onrender.com](https://borrowbox-ft55.onrender.com)

### Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| 🔧 Owner | owner1@borrowbox.com | Test@1234 |
| 🛒 Renter | renter1@borrowbox.com | Test@1234 |
| 🚚 Delivery Agent | delivery1@borrowbox.com | Test@1234 |

---

## ✨ Key Features

### 👥 Multi-Role System
- **Single account, multiple roles** — one person can be a Renter, Owner, and Delivery Agent simultaneously
- **Role switcher** — switch between dashboards instantly
- **5 signup options** — Renter only, Owner only, Delivery Agent only, All roles, Custom combination

### 🛒 For Renters
- Browse tools by category, price, size, weight, and quality
- Book by **hour, day, or slot** (morning/afternoon/evening/night)
- Real-time delivery tracking on map
- Secure advance payment + refundable deposit
- Upload video proof of tool condition after use
- Review and rating system

### 🔧 For Owners (Lenders)
- List tools with photos (minimum 2-3 required), model number, specifications
- Set **3 pricing modes** — hourly, daily, slot-based
- Accept or decline booking requests
- Earnings dashboard with transaction history
- Multiple owners can list the same type of tool

### 🚚 For Delivery Agents
- First-come-first-served job acceptance
- 5-phase delivery flow with GPS tracking
- Video proof mandatory at pickup and delivery
- 4-digit OTP confirmation from renter
- Earnings per delivery

### 🔒 Security & Trust
- **KYC verification** — Aadhaar, PAN, Driving License
- **Video proof** — mandatory condition check before and after rental
- **Account freeze** — automatic on payment failure or fraud
- **Security deposit** — held separately, auto-refunded after successful return
- JWT authentication with httpOnly cookies
- Bcrypt password hashing (cost factor 12)
- Rate limiting on all auth routes

### 💳 Payments
- **Razorpay integration** — UPI, Cards, PhonePe, GPay, Net Banking
- Advance payment + security deposit collected upfront
- **Platform fee:** 15% from renter + 15% from owner + 2% from delivery agent
- **Subscription plan:** ₹5,000/year → platform fee completely waived
- **Late penalty:** price increases per hour beyond agreed return time
- **Delivery charge:** ≤7km = ₹50, beyond 7km = ₹50 + (extra km × ₹5)

### 📊 Admin Dashboard
- Real-time metrics — users, orders, revenue, active rentals
- User management with KYC approval
- Tool listing approval/rejection
- Delivery monitoring with live map
- Payment transactions and refund management
- Subscription management
- Audit logs

---

## 🛠️ Tech Stack

### Frontend
| Technology | Purpose |
|-----------|---------|
| React 18 | UI framework |
| Vite | Build tool |
| TypeScript | Type safety |
| Tailwind CSS | Styling |
| Zustand | State management |
| React Query (TanStack) | Server state & caching |
| React Router v6 | Navigation |
| Recharts | Dashboard charts |
| React Leaflet | Interactive maps (OpenStreetMap) |
| Socket.IO Client | Real-time features |
| Lucide React | Icons |
| React Hot Toast | Notifications |

### Backend
| Technology | Purpose |
|-----------|---------|
| Node.js + Express | Server framework |
| TypeScript | Type safety |
| Prisma ORM | Database access |
| PostgreSQL | Primary database |
| Redis | Caching, OTP, rate limiting |
| Socket.IO | Real-time delivery tracking & chat |
| JWT | Authentication (httpOnly cookies) |
| Bcrypt | Password hashing |
| Cloudinary | Image & video storage |
| Razorpay | Payment gateway |
| Winston | Logging |
| Helmet | Security headers |
| Zod | Input validation |

### Infrastructure
| Service | Usage |
|---------|-------|
| Render | Backend + Frontend hosting |
| Render PostgreSQL | Production database |
| Cloudinary | Media storage |
| GitHub | Version control + CI/CD |

---

## 📱 Pages & Routes

### Public (No Login Required)
```
/                    Landing page
/tools               Browse all tools with filters
/tools/:id           Tool detail with booking card
/how-it-works        Platform explanation
/about               About BorrowBox
/login               Sign in
/register            Role selection → Signup
/terms               Terms of Service
/privacy             Privacy Policy
```

### Renter Dashboard
```
/home                Personalized home with nearby tools
/book/:toolId        3-step booking wizard
/my-orders           Order history (Active/Upcoming/Past)
/orders/:id          Order detail with live delivery tracking
/review/:orderId     Leave a review
/subscription        Subscription plans
/profile             Profile + KYC + saved addresses
```

### Owner Dashboard
```
/owner/dashboard     Overview + recent requests
/owner/add-tool      4-step tool listing wizard
/owner/listings      Manage all listings
/owner/requests      Booking requests (accept/decline)
/owner/earnings      Earnings chart + transaction history
```

### Delivery Agent Dashboard
```
/delivery/dashboard  Online/offline toggle + nearby jobs
/delivery/job/:id    5-phase active job flow
/delivery/history    Completed deliveries
/delivery/earnings   Earnings tracker
```

### Admin Dashboard
```
/dashboard           Live metrics + charts
/users               User management + KYC approval
/tools               Tool listing approval
/orders              Order management
/payments            Payment transactions + refunds
/delivery            Live delivery monitoring map
/subscriptions       Subscription management
/settings            Platform settings + audit log
/notifications       Admin notifications
```

---

## 💡 Business Model

```
Renting price breakdown for each order:
├── Tool rental fee (set by owner)
├── Platform fee: 20% total
│   ├── 10% charged to renter
│   ├── 10% charged to owner
├── Delivery charge
│   ├── ≤7 km → ₹50 flat
│   └── >7 km → ₹50 + (extra km × ₹5)
│       Example: 10km = ₹50 + (3×₹5) = ₹65
│       Example: 12km = ₹50 + (5×₹5) = ₹75
└── Security deposit (refundable)

Premium Subscription: ₹5,000/year
└── Platform fee completely waived for subscriber
```

---

## 🗄️ Database Schema

16 tables covering the complete platform:

```
User          → Core user accounts with roles
UserRole      → Many-to-many: user ↔ roles
Tool          → Tool listings with all specs
ToolImage     → Multiple images per tool
ToolCategory  → 10 categories
Order         → Rental orders with full pricing
Payment       → Payment records + Razorpay data
DeliveryJob   → 5-phase delivery tracking
KycDocument   → KYC submissions per user
Review        → Ratings for tools + users
Subscription  → Premium subscription records
Notification  → Platform notifications
RefreshToken  → JWT refresh token management
OtpRecord     → Phone/email OTP tracking
AuditLog      → Admin action audit trail
Message       → Owner-renter chat per order
```

---

## ⚙️ Installation & Setup

### Prerequisites
- Node.js v18+
- PostgreSQL v14+
- Redis v7+

### Clone the repository
```bash
git clone https://github.com/ShanByte/BorrowBox.git
cd BorrowBox
```

### Access the app
```
Frontend: http://localhost:5173
Backend:  http://localhost:3000
Health:   http://localhost:3000/health
```

---

## 👥 Team

**Team ReUse Rangers**

| Member | Role | College |
|--------|------|---------|
| Shantanu Kakad | AISSMS IOIT, Pune |
| Pruthviraj Kharade | AISSMS IOIT, Pune |
| Shravan Kedari | AISSMS IOIT, Pune |
| Pallavi Jagtap | AISSMS IOIT, Pune |
| Sejal Kurkute | AISSMS IOIT, Pune |

**Mentor:** Mr.V.D.Deshmukh  
**Institution:** AISSMS Institute of Information Technology, Pune  
**Program:** B.Tech Computer Engineering

---

## 🏆 Project Context

BorrowBox was built as part of the **Ideathon 2026** competition at AISSMS IOIT, Pune. The project addresses a real problem in Indian households — expensive tools purchased for one-time use that sit idle 95% of the time.

**Market Opportunity:**
- India's tool rental market is largely unorganised
- 73% of Indian households own tools used less than 5 times per year
- Growing gig economy creates delivery agent opportunity
- UPI penetration enables seamless digital payments

---

## 📄 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgements

- [Unsplash](https://unsplash.com) — Free tool photography
- [OpenStreetMap](https://openstreetmap.org) — Free map tiles
- [Lucide Icons](https://lucide.dev) — Beautiful open-source icons
- [Shadcn/ui](https://ui.shadcn.com) — UI component inspiration
- [Render](https://render.com) — Free hosting platform

---

<div align="center">
  <strong>Made with ❤️ in Pune, India 🇮🇳</strong><br/>
  <em>BorrowBox — The Local Tool & Gear Library</em>
</div>