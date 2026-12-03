FROM python:3.12-slim

WORKDIR /app

#copy requirements.txt into docker image and install all the dependancies 
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt 

#copy all the project files to docker image project path
COPY . .

EXPOSE 5000

# Production server: gunicorn has no interactive debugger, so a stray
# FLASK_DEBUG=1 app setting can never expose one on Azure.
# (docker-compose overrides this with `flask run` for local hot reload.)
CMD exec gunicorn --bind 0.0.0.0:${FLASK_RUN_PORT:-5000} --workers 2 --threads 4 --timeout 60 --access-logfile - app:app