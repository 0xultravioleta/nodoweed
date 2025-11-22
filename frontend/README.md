# NoDoWeed Frontend

Web dashboard for the cannabis traceability system.

## Stack

- **Framework**: Next.js 14 (App Router)
- **Styling**: TailwindCSS
- **State**: React Query
- **Icons**: Lucide React

## Setup

```bash
# Install dependencies
npm install

# Create environment file
echo "NEXT_PUBLIC_API_URL=http://localhost:3001" > .env.local

# Start development server
npm run dev

# Build for production
npm run build
npm run start
```

## Panels

### Panel Breeder (`/breeder`)
- Register new genetic strains
- View genetic status (Pending/Approved/Rejected)
- Track chemotype classification

### Panel ONG/Productores (`/ong`)
- Create batches (seeds, flowers, extracts, products)
- Link batches to approved genetics
- View certification status

### Panel Laboratorio (`/lab`)
- Register chromatographic test results
- View THC/CBD statistics per batch
- Multiple samples per batch (1, 2, 3)

### Panel Regulador (`/regulator`)
- Approve/reject genetic strains
- Certify batches with consistent tests
- View all certifications

### Panel Médico (`/medical`)
- Issue prescriptions by chemotype
- Patient IDs are hashed for privacy
- Set validity periods
- Revoke prescriptions

### Panel Dispensación (`/dispense`)
- Search patient by hash
- View authorized chemotype
- See available products (filtered)
- Dispense with access control
- View dispensation history

## Project Structure

```
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx           # Home
│   ├── globals.css
│   ├── providers.tsx
│   ├── breeder/page.tsx
│   ├── ong/page.tsx
│   ├── lab/page.tsx
│   ├── regulator/page.tsx
│   ├── medical/page.tsx
│   └── dispense/page.tsx
├── components/
│   └── Navbar.tsx
└── lib/
    └── api.ts             # API client
```

## Chemotype Styling

CSS classes for chemotype badges:
- `.chemotype-1` - Red (THC dominant)
- `.chemotype-2` - Purple (Mixed)
- `.chemotype-3` - Green (CBD dominant)

## Environment Variables

| Variable | Description |
|----------|-------------|
| NEXT_PUBLIC_API_URL | Backend API URL |

## Build for Production

```bash
npm run build

# Output is in .next/ directory
# For standalone output (Docker):
# next.config.js has output: 'standalone'
```

## Deployment

### Vercel
```bash
vercel
```

### AWS S3 + CloudFront
```bash
npm run build
# Upload out/ to S3 bucket
# Configure CloudFront distribution
```

### Docker
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build
CMD ["npm", "start"]
```
