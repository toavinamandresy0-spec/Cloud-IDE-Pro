FROM docker.io/library/php:8.2-cli-alpine
RUN addgroup -S runner && adduser -S runner -G runner
RUN apk add --no-cache python3
WORKDIR /app
COPY runner.py ./
RUN chown runner:runner /app
USER runner
ENV LANG_NAME=php PORT=4002 EXEC=php EXT=.php TIMEOUT=10
EXPOSE 4002
CMD ["python3", "runner.py"]
