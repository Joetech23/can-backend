# CAN Backend API

Node.js + Express REST API for Care Access Nigeria. Handles all business logic, database operations, and payment verification.

**Local base URL:** `http://localhost:5000`

---

## Setup

```bash
npm install
cp .env.example .env   # fill in credentials
npm run dev
```

---

## Module Status

| Module | Route prefix | Status | Notes |
|---|---|---|---|
| Auth | `/api/auth` | ✅ Complete | signup, login, getMe |
| Contact | `/api/contact` | ✅ Complete | saves to DB · email notification TODO |
| Bookings | `/api/bookings` | ✅ Complete | create + Paystack verify · confirmation email TODO |
| Payments | `/api/payments` | 🔜 Phase 2 | placeholder only |
| Requests | `/api/requests` | 🔜 Phase 2 | placeholder — `POST /additional-care` needed in Phase 1 |
| Patients | `/api/patients` | 🔜 Phase 2 | EMR stub |
| Triage | `/api/triage` | 🔜 Phase 2 | nurse triage stub |
| Consultations | `/api/consultations` | 🔜 Phase 2 | SOAP notes stub |
| Tasks | `/api/tasks` | 🔜 Phase 2 | task engine stub |
| Timeline | `/api/timeline` | 🔜 Phase 2 | audit log stub |

> **Missing Phase 1 routes** (frontend already calls these — need to be built):
> - `POST /api/enquiries/organisation` — org enquiry form (no module exists yet)
> - `POST /api/requests/additional-care` — care request form

---

## API Endpoints

### Health
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | None | Server status, version, environment |

### Auth
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | None | Create Supabase Auth user + profile + optional pending membership |
| POST | `/api/auth/login` | None | Sign in with email + password |
| GET | `/api/auth/me` | Bearer JWT | Get current user's profile + memberships |

**Signup body:**
```json
{
  "email": "user@example.com",
  "password": "min8chars",
  "full_name": "Ada Okafor",
  "phone": "+2348000000000",
  "plan": "personal",
  "billing_cycle": "monthly"
}
```

### Contact
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/contact` | None | Save contact form to `contact_submissions` table |

**Body:** `full_name`, `email`, `message` (required) · `phone`, `subject` (optional)

### Bookings
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/bookings` | None | Save pending booking before Paystack popup opens |
| POST | `/api/bookings/verify-payment` | None | Verify Paystack reference server-side, confirm booking |

**Booking body:**
```json
{
  "full_name": "Ada Okafor",
  "email": "user@example.com",
  "phone": "+2348000000000",
  "preferred_date": "2026-05-10",
  "preferred_time": "10:00 AM",
  "paystack_reference": "CAN-CONSULT-1234567890"
}
```

---

## Consultation Booking Payment Flow

```
1. Frontend: POST /api/bookings          → saves record with payment_status: 'pending'
2. Frontend: opens Paystack popup
3. User:     completes payment on Paystack
4. Paystack: fires onSuccess callback
5. Frontend: POST /api/bookings/verify-payment  { reference }
6. Backend:  calls Paystack API server-side to verify
7. Backend:  checks amount ≥ 800000 kobo (₦8,000)
8. Backend:  updates booking → payment_status: 'paid', status: 'confirmed'
9. Backend:  inserts record into payments table
10. Frontend: shows confirmation screen
```

> ⚠️ Step 6 is the source of truth. Never trust the frontend `onSuccess` callback alone.

---

## Supabase Tables Used (Phase 1)

| Table | Written by | Description |
|---|---|---|
| `profiles` | Auth signup trigger + controller | User profile, role, phone, onboarding flag |
| `memberships` | Auth signup controller | Plan, billing cycle, status |
| `contact_submissions` | Contact controller | Form data from /contact page |
| `consultation_bookings` | Bookings controller | Date, time, payment status, Paystack response |
| `payments` | Bookings verify controller | Payment audit log |

---

## File Structure

```
Backend/
├── .env.example
├── package.json
└── src/
    ├── server.js                  → Entry point — route registration, middleware, CORS
    ├── middleware/
    │   ├── auth.middleware.js     → requireAuth (JWT verify) + requireRole (RBAC)
    │   └── error.middleware.js    → central error handler + 404
    ├── utils/
    │   ├── supabase.js            → service role client (DB) + anon client (JWT verify)
    │   └── paystack.js            → verifyTransaction(), createSubscription()
    └── modules/
        ├── auth/                  → ✅ signup · login · getMe
        ├── contact/               → ✅ submitContact (email TODO)
        ├── bookings/              → ✅ createBooking · verifyPayment (email TODO)
        ├── payments/              → 🔜 Phase 2 placeholder
        ├── requests/              → 🔜 Phase 2 placeholder (POST /additional-care needed)
        ├── patients/              → 🔜 Phase 2
        ├── triage/                → 🔜 Phase 2
        ├── consultations/         → 🔜 Phase 2
        ├── tasks/                 → 🔜 Phase 2
        └── timeline/              → 🔜 Phase 2
```

---

## TODOs Before Phase 1 Launch

- [ ] Add Resend email notification in `contact.controller.js`
- [ ] Add Resend booking confirmation email in `bookings.controller.js`
- [ ] Create `POST /api/enquiries/organisation` (new module or add to existing)
- [ ] Create `POST /api/requests/additional-care` in requests module
- [ ] Create `POST /api/memberships/enquiry` for MembershipForm

---

## Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start with nodemon (auto-restart on file changes) |
| `npm start` | Start for production |
