FROM node:20-slim

WORKDIR /app

# Install openssl for Prisma
RUN apt-get update -qq && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source
COPY . .

# Generate Prisma client
RUN npx prisma generate

# Build Next.js
RUN npm run build

EXPOSE 3000

# Entrypoint: migrate, seed (idempotent), then start
CMD ["sh", "-c", "npx prisma migrate deploy && node prisma/seed-docker.js && npm start"]
