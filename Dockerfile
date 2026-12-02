FROM node:20-alpine

WORKDIR /app
ENV NODE_ENV=production

COPY package.json pnpm-lock.yaml ./
RUN corepack enable && pnpm install --frozen-lockfile --prod

COPY server.js ./
COPY public ./public
RUN mkdir -p data

EXPOSE 3000
CMD ["node", "server.js"]
