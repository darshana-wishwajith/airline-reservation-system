FROM python:3.12-slim

WORKDIR /app

# Install the Python packages first (this layer is cached between builds)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the backend code
COPY . .

EXPOSE 5000

# Start the app with gunicorn, a production web server (used on Azure).
# docker-compose.yml replaces this with "flask run" for local development.
CMD exec gunicorn --bind 0.0.0.0:${FLASK_RUN_PORT:-5000} --workers 2 --threads 4 --timeout 60 --access-logfile - app:app
