FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js index.html sw.js manifest.webmanifest ./
COPY dist ./dist
COPY icons ./icons
RUN mkdir -p /app/data && chown node:node /app/data
VOLUME ["/app/data"]
USER node
ENV PORT=3000 DATA_DIR=/app/data
EXPOSE 3000
CMD ["node","server.js"]
