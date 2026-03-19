FROM docker.io/library/amazoncorretto:21-alpine
RUN addgroup -S runner && adduser -S runner -G runner
RUN apk add --no-cache python3
WORKDIR /app
COPY runner.py ./
RUN chown runner:runner /app
USER runner
ENV LANG_NAME=java PORT=4003 EXEC="java" EXT=.java TIMEOUT=15
EXPOSE 4003
CMD ["python3", "runner.py"]
