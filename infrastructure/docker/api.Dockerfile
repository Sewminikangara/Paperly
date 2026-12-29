# Build from the repository root: docker build -f infrastructure/docker/api.Dockerfile .
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY packages/config/package.json packages/config/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @paperly/api --workspace @paperly/shared --include-workspace-root
COPY packages packages
COPY apps/api apps/api
RUN npm run build -w @paperly/shared && npm run build -w @paperly/api \
  && npm prune --omit=dev --workspace @paperly/api --workspace @paperly/shared

FROM node:26-alpine
ENV NODE_ENV=production
WORKDIR /app/apps/api
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/packages/shared/package.json /app/packages/shared/
COPY --from=build /app/packages/shared/dist /app/packages/shared/dist
COPY --from=build /app/apps/api/package.json ./
COPY --from=build /app/apps/api/dist ./dist
RUN mkdir -p /data/storage && chown node:node /data/storage
USER node
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.API_PORT||4000)+'/api/health/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "dist/main.js"]
