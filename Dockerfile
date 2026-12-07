FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY server.js index.html sw.js manifest.webmanifest ./
COPY dist ./dist
COPY icons ./icons
USER node
ENV PORT=3000
EXPOSE 3000
CMD ["node","server.js"]
