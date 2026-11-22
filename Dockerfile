# One container for the whole application: the API (NestJS), which also serves
# the built web app. The database is PostgreSQL, given by DATABASE_URL.
#
# At start-up it brings the database up to date (migrations), makes sure the
# reference data and the first administrator exist (seed), then starts.
FROM node:24-slim

WORKDIR /app

# Dependencies first, so this layer is reused while only the code changes.
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY packages/labor-rules/package.json packages/labor-rules/
RUN npm ci

COPY . .
# Rules, database client, API, web app.
RUN npm run build

ENV NODE_ENV=production
ENV WEB_DIST=/app/apps/web/dist
# The host says which port to listen on (PORT); 3000 otherwise.
EXPOSE 3000

CMD ["npm", "run", "start:hosted"]
