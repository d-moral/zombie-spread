FROM nginx:alpine

ARG DEV=false

COPY . /usr/share/nginx/html

RUN sed -i "s/__DEV__/${DEV}/g" /usr/share/nginx/html/js/api.js

EXPOSE 80
