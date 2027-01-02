# Smart Waste Management & Recycling Platform

A full-stack starter project using React + Vite, Node.js, Express and MongoDB/Mongoose.

## Included modules

1. **Disposal Guide** – search waste items and view disposal steps, precautions and reuse ideas.
2. **Sell Waste** – view selling information and search nearby agencies stored in MongoDB.
3. **Scrap & Waste Bidding Marketplace** – create listings for one or multiple unwanted items, place bids, accept one bid and chat privately with the accepted buyer.
4. **Admin seed** – creates a first admin account from environment variables.
5. **Optional AI** – image identification is intentionally left as a manual-confirmation-ready integration point. The app works without an AI API key.

> This is a functional academic-project starter, not a production marketplace. Before public launch, add stronger moderation, rate limiting, email verification, secure image storage, backups, audit logs and a formal privacy policy.

## Requirements

- Node.js 20 or newer recommended
- npm
- MongoDB Atlas account or local MongoDB
- VS Code

## 1. Configure the backend

```bash
cd server
cp .env.example .env
npm install
```

Edit `server/.env`:

```env
PORT=5000
MONGO_URI=mongodb+srv://...
JWT_SECRET=replace_with_a_long_random_secret
CLIENT_URL=http://localhost:5173
ADMIN_NAME=Project Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=ChangeThisPassword123!
```

Create the admin account and seed sample waste/agency data:

```bash
npm run seed
```

Start the backend:

```bash
npm run dev
```

Backend runs at `http://localhost:5000`.

## 2. Configure the frontend

Open another terminal:

```bash
cd client
cp .env.example .env
npm install
npm run dev
```

Frontend runs at `http://localhost:5173`.

## 3. Demo workflow

1. Sign in using the admin account configured in `server/.env`.
2. Create a normal user account using Register.
3. Add a marketplace listing as the normal user.
4. Sign in with another account and place a bid.
5. Sign back in as the seller, open My Listings and accept a bid.
6. Open Messages to chat with the accepted bidder.
7. Use Disposal Guide and Sell Waste from the homepage.

## API overview

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `GET /api/waste`
- `GET /api/waste/:id`
- `GET /api/selling/:wasteItemId`
- `GET /api/agencies/nearby?lat=10.78&lng=76.65&material=Plastic&radiusKm=10`
- `GET /api/listings`
- `POST /api/listings`
- `GET /api/listings/mine`
- `GET /api/listings/:id`
- `POST /api/listings/:id/bids`
- `POST /api/bids/:bidId/accept`
- `GET /api/conversations`
- `GET /api/conversations/:id/messages`
- `POST /api/conversations/:id/messages`
- `POST /api/admin/waste`
- `PUT /api/admin/waste/:id`
- `POST /api/admin/agencies`
- `PUT /api/admin/agencies/:id`

## Important implementation notes

- Agency geospatial search requires a `2dsphere` index. The Agency model creates it.
- Coordinates use GeoJSON order `[longitude, latitude]`.
- External discovery via Google Places / Overpass is not wired in this starter. Start with verified agency records entered by the admin. External discovery can be added later while clearly marking discovered results as unverified.
- Listing photos are stored in `server/uploads` for local development. For Render production, replace local uploads with Cloudinary, S3 or another persistent object-storage service.
- Chat uses Socket.IO for live messages and also stores messages in MongoDB.
- Bid acceptance uses a MongoDB transaction. MongoDB Atlas replica sets support transactions; a standalone local MongoDB may need replica-set configuration. If transactions are unavailable, use a replica-set Atlas cluster for reliable acceptance.
- No payment processing is included. Seller and buyer arrange collection and payment independently.
- Use only safe and lawful materials. Hazardous waste should be directed to authorised facilities and should not be traded through ordinary listings.

## Deployment outline

- Backend: Render Web Service, root directory `server`, build command `npm install`, start command `npm start`.
- Frontend: Vercel, root directory `client`, build command `npm run build`, output directory `dist`.
- Set `CLIENT_URL` on Render to your deployed frontend URL.
- Set `VITE_API_URL` on Vercel to your Render backend URL plus `/api`.
- Use persistent object storage for uploaded photos before production deployment.
