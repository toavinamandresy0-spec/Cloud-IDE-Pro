FROM docker.io/library/golang:1.22-alpine
RUN addgroup -S runner && adduser -S runner -G runner
RUN apk add --no-cache python3
WORKDIR /app
COPY runner.py ./
RUN chown runner:runner /app
USER runner
ENV LANG_NAME=go PORT=4004 EXEC="go run" EXT=.go TIMEOUT=15
EXPOSE 4004
CMD ["python3", "runner.py"]
