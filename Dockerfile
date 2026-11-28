FROM nginx:1.27-alpine

COPY index.html styles.css config.js data.js app.js /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets

EXPOSE 80
