FROM python:3.12-slim

# NEXUS uses only the Python standard library: no pip install, no third-party deps.
ENV PYTHONUNBUFFERED=1 \
    PORT=8787 \
    NEXUS_DATA_DIR=/data

WORKDIR /app
COPY server.py index.html styles.css app.js ./
RUN mkdir -p /data

VOLUME ["/data"]
EXPOSE 8787

HEALTHCHECK --interval=15s --timeout=3s --start-period=5s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8787/api/health', timeout=2)" || exit 1

CMD ["python", "server.py"]
