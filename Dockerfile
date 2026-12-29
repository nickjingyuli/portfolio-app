# syntax=docker/dockerfile:1.6

FROM node:22-alpine AS build
WORKDIR /app/flight
COPY flight/package.json flight/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY src/portfolio.js /app/src/portfolio.js
COPY flight/index.html flight/vite.config.js flight/build.mjs flight/pack.mjs ./
COPY flight/src ./src
COPY flight/models/district.glb ./models/district.glb
COPY flight/tests ./tests
RUN npm test && npm run build

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/flight/dist/index.html /usr/share/nginx/html/index.html
COPY --from=build /app/flight/dist/assets /usr/share/nginx/html/assets
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
