FROM node:22-alpine AS build
WORKDIR /usr/src/app

COPY ./nextjs/package.json ./nextjs/yarn.lock ./
RUN yarn install --frozen-lockfile

COPY ./nextjs ./
ENV NEXT_TELEMETRY_DISABLED=1
RUN yarn build


FROM node:22-alpine AS production
WORKDIR /usr/src/app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=build --chown=node /usr/src/app ./

USER node
EXPOSE 3000
CMD ["yarn", "start"]
