FROM node:24-bookworm-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY tsconfig.json ./
COPY src/lib ./src/lib
COPY src/types ./src/types
COPY backend ./backend
USER node
ENV NODE_ENV=production BACKEND_HOST=0.0.0.0
EXPOSE 4000
CMD ["npm", "run", "start:api"]
