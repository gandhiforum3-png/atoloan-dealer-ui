# Stage 1: Build
FROM node:22.23.4-alpine@sha256:fe4f6d74e20370acb04ad889077d14d0f64a9c8ea6a42bc60cddf1e844699914 AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VITE_API_URL
ENV VITE_API_URL=$VITE_API_URL
# cookie: the site's own password sign-in; gateway: sign-in at auth.<domain> through the
# gateway on dealer-api.<domain> (auth plan step 3). Switch only once its gateway routes are live.
ARG VITE_AUTH_MODE=cookie
ENV VITE_AUTH_MODE=$VITE_AUTH_MODE
RUN npm run build

# Stage 2: Serve
FROM nginx:1.31.6-alpine@sha256:785835ea65db4bba6f021acc0f3be91b0fef76a53fe41f8588c6698d2aed0606
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
