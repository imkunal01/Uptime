FROM node:22-alpine

RUN apk add --no-cache openssl

WORKDIR /app

COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json

RUN npm ci

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN npm run prisma:generate --workspace=@uptime/api && npm run build --workspace=@uptime/shared

EXPOSE 3000

CMD ["npm", "run", "dev", "--workspace=@uptime/api"]
