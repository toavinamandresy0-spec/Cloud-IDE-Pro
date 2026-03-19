FROM docker.io/library/ruby:3.3-alpine
RUN addgroup -S runner && adduser -S runner -G runner
RUN apk add --no-cache python3
WORKDIR /app
COPY runner.py ./
RUN chown runner:runner /app
USER runner
ENV LANG_NAME=ruby PORT=4005 EXEC=ruby EXT=.rb TIMEOUT=10
EXPOSE 4005
CMD ["python3", "runner.py"]
