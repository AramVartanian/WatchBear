FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /usr/src/app

COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt

# App code plus the schema, demo data and demo seed used on first start
COPY ./src /usr/src/app
COPY ./script.sql ./demo_seed.sql /usr/src/app/
COPY ./CSVs /usr/src/app/CSVs

RUN useradd --create-home --uid 10001 watchbear && chown -R watchbear /usr/src/app
USER watchbear

EXPOSE 8080
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080", "--workers", "2"]
