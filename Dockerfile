FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080 \
    DATA_DIR=/data

WORKDIR /app

COPY server.py ./
COPY static ./static

RUN mkdir -p /data

EXPOSE 8080

CMD ["python3", "server.py"]
