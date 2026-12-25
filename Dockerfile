FROM node:24-bookworm-slim
WORKDIR /app
COPY package*.json ./
COPY apps/api/package.json apps/api/
COPY apps/worker/package.json apps/worker/
COPY apps/web/package.json apps/web/
COPY packages/shared/package.json packages/shared/
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && mkdir -p .data && chown -R node:node .data && chown node:node .
USER node
EXPOSE 5000
CMD ["sh","-c","npm run setup:demo && npm start"]
