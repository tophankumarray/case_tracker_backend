FROM node:18-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

# uploads directory must exist and be writable
RUN mkdir -p uploads

EXPOSE 5000

CMD ["node", "server.js"]
