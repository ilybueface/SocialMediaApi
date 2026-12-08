FROM python:3.12-slim
RUN useradd -M -u 1000 bot
WORKDIR /app
COPY requirements-tg.txt .
RUN pip install -r requirements-tg.txt
COPY . .
USER bot
CMD ["python", "bot.py"]
