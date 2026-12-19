FROM python:3.13-slim
WORKDIR /app
COPY ai-service/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd -m exercise && chown exercise /app
COPY ai-service/*.py .
USER exercise
CMD ["python","-m","uvicorn","main:app","--host","0.0.0.0","--port","8044"]
