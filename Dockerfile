# ---- build stage: install everything, run tests' compiler, build server + client ----
FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

# ---- runtime stage: only compiled output + production deps ----
FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production \
    PORT=3000
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/server/package.json ./server/
COPY --from=build /app/server/dist ./server/dist
COPY --from=build /app/server/data ./server/data
COPY --from=build /app/client/dist ./client/dist
RUN mkdir -p /app/server/storage && chown -R node:node /app/server/storage
USER node
EXPOSE 3000
CMD ["node", "server/dist/index.js"]
