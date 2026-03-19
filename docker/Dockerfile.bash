FROM docker.io/library/alpine:3.19
RUN addgroup -S runner && adduser -S runner -G runner
RUN apk add --no-cache python3 bash
WORKDIR /app
COPY runner.py ./
RUN chown runner:runner /app
USER runner
ENV LANG_NAME=bash PORT=4006 EXEC=bash EXT=.sh TIMEOUT=10
EXPOSE 4006
CMD ["python3", "runner.py"]
