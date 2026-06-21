@echo off
echo Starting DocuSense backend...
call venv\Scripts\activate
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
