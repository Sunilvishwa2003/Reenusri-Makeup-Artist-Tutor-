FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/package.json
COPY frontend/package.json ./frontend/package.json
COPY packages/shared/package.json ./packages/shared/package.json
COPY tsconfig.base.json ./tsconfig.base.json
RUN npm ci --omit=dev --workspace=@reenusri/backend --workspace=@reenusri/shared --include-workspace-root=false
COPY backend ./backend
COPY packages/shared ./packages/shared
USER node
ENV NODE_ENV=production BACKEND_HOST=0.0.0.0
EXPOSE 4000
CMD ["npm", "run", "start", "--workspace=@reenusri/backend"]
