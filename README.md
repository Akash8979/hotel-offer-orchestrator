# Hotel Offer Orchestrator

Aggregates hotel offers from two mock suppliers, deduplicates by hotel name, selects the best (cheapest) price per hotel, and supports price-range filtering backed by Redis.

**Stack:** Node.js · TypeScript · Express · Temporal.io · Redis · Docker Compose

---

## Architecture

```
Client
  └─► Express API (/api/hotels)
        └─► Temporal Client ──► hotelSearchWorkflow
                                  ├─► fetchSupplierA (activity)  ──► GET /supplierA/hotels
                                  ├─► fetchSupplierB (activity)  ──► GET /supplierB/hotels
                                  ├─► Deduplicate (best price per name)
                                  └─► persistHotelsToRedis (activity)
                                          └─► Redis Hash + Sorted Set
                                                └─► ZRANGEBYSCORE for price filtering
```

### Key design decisions

| Concern | Approach |
|---|---|
| Parallel supplier calls | `Promise.all` inside Temporal workflow |
| Deduplication | `Map<hotelName, Hotel>` — cheapest wins |
| Caching | Redis Hash (`hotels:{city}:data`) with 5-min TTL |
| Price filtering | Redis Sorted Set (`hotels:{city}:prices`) — `ZRANGEBYSCORE` |
| Resilience | Activities auto-retry (3×); supplier failures return `[]` so the other supplier still serves |

---

## Prerequisites

- [Docker](https://docs.docker.com/get-docker/) + Docker Compose v2
- Node.js 20+ (for local development only)

---

## Quick Start (Docker — recommended)

```bash
git clone <repo-url>
cd hotel-offer-orchestrator

docker compose up --build
```

Services started:

| Service | URL |
|---|---|
| Hotel API | http://localhost:3000 |
| Temporal UI | http://localhost:8080 |
| Redis | localhost:6379 |
| Temporal gRPC | localhost:7233 |

> **Note:** Temporal takes ~30s to initialise on first run. The `app` container waits for it automatically.

---

## Local Development

```bash
cp .env.example .env

# Start dependencies only
docker compose up postgresql temporal redis -d

npm install
npm run dev
```

---

## API Reference

### `GET /api/hotels?city=<city>`

Returns the best-priced, deduplicated hotel list for a city.

**Query params:**

| Param | Required | Description |
|---|---|---|
| `city` | Yes | City name (case-insensitive) |
| `minPrice` | No | Minimum price filter (Redis range query) |
| `maxPrice` | No | Maximum price filter (Redis range query) |

**Example:**

```bash
curl "http://localhost:3000/api/hotels?city=delhi"
curl "http://localhost:3000/api/hotels?city=delhi&minPrice=5000&maxPrice=8000"
```

**Response (200):**

```json
[
  { "name": "Holtin",      "price": 5340, "supplier": "Supplier B", "commissionPct": 20 },
  { "name": "Radison",     "price": 5900, "supplier": "Supplier A", "commissionPct": 13 },
  { "name": "Hyatt Regency","price": 7200, "supplier": "Supplier B", "commissionPct": 17 },
  { "name": "Grand Palace","price": 8200, "supplier": "Supplier B", "commissionPct": 14 },
  { "name": "ITC Maurya",  "price": 9500, "supplier": "Supplier A", "commissionPct": 14 },
  { "name": "Taj Mahal",   "price": 9200, "supplier": "Supplier B", "commissionPct": 12 }
]
```

### `GET /health`

Reports health of both suppliers and Redis.

```json
{
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "services": {
    "supplierA": { "status": "healthy", "latencyMs": 3 },
    "supplierB": { "status": "healthy", "latencyMs": 2 },
    "redis":     { "status": "healthy" }
  }
}
```

Returns `200` when all healthy, `207` when any service is degraded.

### `GET /supplierA/hotels` · `GET /supplierB/hotels`

Mock supplier endpoints returning static hotel arrays.

---

## Mock Data (Overlapping Hotels)

| Hotel | Supplier A | Supplier B | Winner |
|---|---|---|---|
| Holtin | 6000 | **5340** | Supplier B |
| Grand Palace | 8500 | **8200** | Supplier B |
| The Leela (mumbai) | 12000 | **11500** | Supplier B |
| Marriott (mumbai) | **7800** | 8100 | Supplier A |
| Radison | 5900 | — | Supplier A |
| ITC Maurya | 9500 | — | Supplier A |
| Taj Mahal | — | 9200 | Supplier B |
| Hyatt Regency | — | 7200 | Supplier B |

---

## Testing with Postman

Import `postman_collection.json` into Postman. The collection includes:

- Valid city with overlapping hotels (`city=delhi`)
- City with no results (`city=atlantis`)
- Price range filter (`minPrice=5000&maxPrice=8000`)
- Missing required param (400 error)
- Health check

---

## Project Structure

```
src/
├── activities/     # Temporal activities (supplier fetch, Redis persist)
├── workflows/      # Temporal workflow (orchestration + deduplication)
├── routes/         # Express route handlers
├── services/       # Redis client + query helpers
├── temporal/       # Temporal client singleton
├── logger.ts       # Winston logger
├── types.ts        # Shared TypeScript types
├── worker.ts       # Temporal worker bootstrap
└── index.ts        # Express app + startup
```
