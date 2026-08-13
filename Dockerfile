FROM python:3.12-slim

WORKDIR /app

#copy requirements.txt into docker image and install all the dependancies 
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt 

#copy all the project files to docker image project path
COPY . .

EXPOSE 5000

CMD ["flask", "run", "--host=0.0.0.0"]