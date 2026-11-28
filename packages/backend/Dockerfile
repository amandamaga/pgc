# Imagem do backend do PGC para o Cloud Run (28/11/2026).
# O banco continua no Neon: a imagem não roda migration nem seed.
FROM node:22-slim AS build
WORKDIR /app
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npx prisma generate --schema src/prisma/schema.prisma \
 && npm run build \
 && npm prune --omit=dev

FROM node:22-slim
WORKDIR /app
RUN apt-get update -y && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# O Cloud Run define PORT=8080; o servidor lê PORT do ambiente.
EXPOSE 8080
CMD ["node", "dist/server.js"]
