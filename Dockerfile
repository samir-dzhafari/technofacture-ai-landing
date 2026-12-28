FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG PUBLIC_URL
ARG NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY
ENV PUBLIC_URL=${PUBLIC_URL} NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY=${NEXT_PUBLIC_YANDEX_CAPTCHA_SITE_KEY}
RUN npm run check && npm test && npm run build

FROM node:22-alpine AS production
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
RUN mkdir -p .local && chown node:node .local && chmod 700 .local
USER node
EXPOSE 3000
CMD ["node", "server.js"]

FROM build AS worker
ENV NODE_ENV=production
USER node
CMD ["node", "--import", "tsx", "src/jobs/worker.ts"]
