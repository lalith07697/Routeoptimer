# 🚀 RouteOptimizer — AI-Powered Smart Delivery Route Optimization System

A production-ready SaaS logistics platform with real-time GPS tracking, AI route optimization, and three separate portals for Admin, Rider, and Customer.

[![Tech Stack](https://img.shields.io/badge/React-18-61DAFB?logo=react)](https://react.dev)
[![Node.js](https://img.shields.io/badge/Node.js-20-339933?logo=node.js)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://www.typescriptlang.org)
[![Prisma](https://img.shields.io/badge/Prisma-5-2D3748?logo=prisma)](https://www.prisma.io)
[![Socket.io](https://img.shields.io/badge/Socket.io-4-010101?logo=socket.io)](https://socket.io)

---

## 📋 Features

### Admin Portal (`/admin`)
- 📊 Live dashboard with real-time stats
- 🗺️ Live map showing all active riders
- 📦 Order management with search, filter, bulk actions
- 🛵 Rider management (create, assign, monitor)
- 🔄 AI route optimization (OR-Tools VRP + fallback)
- 📈 Analytics charts (Recharts)

### Rider Portal (`/rider`)
- 🗺️ Optimized route map with OSRM road polylines
- 📦 Today's delivery list with customer contact
- 🟢 Online/Offline toggle with live GPS sharing
- ✅ Delivery completion with OTP verification
- 📍 Real-time location broadcast via Socket.io

### Customer Portal (`/customer`)
- 🛍️ Order creation with address geocoding (Nominatim)
- 📍 Live rider tracking on map
- 📬 Real-time notifications via Socket.io
- 📋 Order history with status timeline
- ⭐ Post-delivery rating system

---

## 🏗️ Architecture

```
delivery-route-optimizer/
├── frontend/           # React 18 + Vite + TailwindCSS
│   └── src/
│       ├── portals/   # admin/ rider/ customer/
│       ├── components/
│       ├── services/  # axios API client
│       ├── store/     # Zustand state
│       └── hooks/
├── backend/            # Node.js + Express + TypeScript
│   └── src/
│       ├── modules/   # auth/ orders/ rider/ admin/ routes/
│       ├── middleware/ # auth, rate-limit, error handler
│       ├── socket/    # Socket.io server
│       └── config/    # Prisma client
├── optimization-service/  # Python FastAPI + OR-Tools
└── shared/             # Shared TypeScript types
```

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ 
- Python 3.10+ (optional, for OR-Tools)
- npm 8+

### 1. Install dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Setup database
```bash
cd backend
npx prisma db push
npx ts-node prisma/seed.ts
```

### 3. Start backend
```bash
cd backend
npm run dev
# Runs on http://localhost:3001
```

### 4. Start frontend
```bash
cd frontend
npm run dev
# Runs on http://localhost:5173
```

### 5. Start optimization service (optional)
```bash
cd optimization-service
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8001
```

---

## 🔑 Demo Credentials

| Portal | Email | Password |
|--------|-------|----------|
| **Admin** | admin@routeoptimizer.com | Admin@123456 |
| **Rider** | arjun@rider.com | Rider@12345 |
| **Customer** | anjali@customer.com | Customer@12345 |

---

## 🌐 API Overview

### Authentication
```
POST /api/auth/register     # Customer self-registration
POST /api/auth/login        # Login (portal param: admin|rider|customer)
POST /api/auth/refresh      # Refresh access token
POST /api/auth/logout       # Logout
POST /api/auth/logout-all   # Logout from all devices
```

### Orders
```
POST   /api/orders                    # Create order (customer)
GET    /api/orders/my                 # My orders (customer)
GET    /api/orders/my/:id/track       # Track order with rider location
PATCH  /api/orders/my/:id/cancel      # Cancel order
POST   /api/orders/my/:id/rate        # Rate delivery
GET    /api/orders/admin/all          # All orders (admin)
PATCH  /api/orders/admin/:id/status   # Update status (admin)
PATCH  /api/orders/admin/:id/assign   # Assign rider (admin)
```

### Rider
```
GET    /api/rider/profile             # Rider profile
GET    /api/rider/deliveries          # Today's deliveries
GET    /api/rider/route               # Today's optimized route
PATCH  /api/rider/status              # Go online/offline
PATCH  /api/rider/location            # Update GPS position
POST   /api/rider/deliveries/:id/complete  # Complete delivery
```

### Route Optimization
```
POST   /api/routes/optimize           # Calculate optimized sequence
POST   /api/routes/generate           # Generate + save route for rider
GET    /api/routes                    # List routes
```

### Admin
```
GET    /api/admin/dashboard/stats     # Dashboard statistics
GET    /api/admin/riders              # All riders
POST   /api/admin/riders              # Create rider
GET    /api/admin/customers           # All customers
GET    /api/admin/analytics           # Analytics data
```

### Geocoding
```
GET    /api/geocode/search?q=...      # Address autocomplete (Nominatim)
POST   /api/geocode/convert           # Address → lat/lng
```

---

## 🗄️ Database Schema

| Table | Purpose |
|-------|---------|
| User | Base user with role (ADMIN/RIDER/CUSTOMER) |
| Admin | Admin profile |
| Customer | Customer profile |
| Rider | Rider with GPS location, online status |
| Order | Full order with 12-status lifecycle |
| Address | Geocoded addresses |
| Route | Optimized route per rider per day |
| RouteStop | Individual stops in sequence |
| TrackingHistory | GPS breadcrumb trail |
| Notification | Customer notifications |
| Feedback | Post-delivery ratings |
| Invoice | Invoice data |
| DeliveryProof | OTP/photo/signature verification |
| RefreshToken | JWT refresh tokens |
| Setting | System configuration |

---

## 📡 Socket.io Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `rider:location_update` | Server → Admin/Customer | Live GPS update |
| `rider:status_change` | Server → Admin | Online/Offline |
| `order:status` | Server → Customer | Status changed |
| `order:new` | Server → Admin | New order placed |
| `notification:new` | Server → Customer | New notification |
| `rider:location` | Rider → Server | GPS emit |
| `order:join` | Client → Server | Join order tracking room |

---

## 🗺️ Maps & Geocoding

- **Map Tiles**: OpenStreetMap (free, no API key)
- **Geocoding**: Nominatim API (free, converts address → lat/lng)
- **Routing**: OSRM (free, provides actual road polylines)
- **Library**: React Leaflet

---

## 🔧 Route Optimization

**Python Service (Priority)**:
- Google OR-Tools VRP solver
- Vehicle Routing Problem with time windows
- Minimizes total distance and time

**TypeScript Fallback** (when Python unavailable):
- Nearest Neighbor heuristic
- 2-opt improvement pass
- Same response shape as Python service

---

## 🔐 Security

- JWT access tokens (15 min expiry)
- Refresh token rotation (7 days)
- bcrypt password hashing (12 rounds)
- Role-based guards (ADMIN/RIDER/CUSTOMER)
- Helmet.js security headers
- Rate limiting (200 req/15min, 20 auth req/15min)
- CORS restricted to frontend origin
- httpOnly cookies for refresh tokens

---

## 🚢 Deployment

### Frontend → Vercel
```bash
cd frontend
npm run build
# Deploy dist/ to Vercel
```

### Backend → Render
```bash
# Set environment variables on Render
# DATABASE_URL=postgresql://...
# JWT_SECRET=...
# REFRESH_TOKEN_SECRET=...
npm run prisma:migrate:deploy
npm start
```

### Database → Neon PostgreSQL
```
DATABASE_URL=postgresql://user:password@ep-xxx.neon.tech/neondb?sslmode=require
```
Change `schema.prisma` provider from `sqlite` to `postgresql`.

---

## 📁 Environment Variables

### Backend `.env`
```env
PORT=3001
NODE_ENV=development
DATABASE_URL=file:./dev.db
JWT_SECRET=your-32-char-minimum-secret
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_SECRET=your-32-char-refresh-secret
REFRESH_TOKEN_EXPIRES_IN=7d
FRONTEND_URL=http://localhost:5173
OPTIMIZATION_SERVICE_URL=http://localhost:8001
ADMIN_EMAIL=admin@routeoptimizer.com
ADMIN_PASSWORD=Admin@123456
```

### Frontend `.env`
```env
VITE_API_URL=http://localhost:3001
VITE_SOCKET_URL=http://localhost:3001
```
