FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PORT=8080

COPY index.html styles.css data.js app.js server.py ./

EXPOSE 8080

CMD ["python3", "server.py"]
