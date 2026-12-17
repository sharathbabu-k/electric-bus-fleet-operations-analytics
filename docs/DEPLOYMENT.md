# Free Deployment Guide

This application can be deployed at **$0 cost** using any of the following free tiers:

1. **Render (Free Web Service)**:
   - Connect your GitHub repository.
   - Build Command: `pip install -r requirements.txt && python data/generate_data.py && python db/build_db.py`
   - Start Command: `gunicorn app:create_app()` (add `gunicorn` to `requirements.txt` if deploying to Render).

2. **PythonAnywhere (Free Beginner Account)**:
   - Upload the project, create a virtualenv, run `generate_data.py` and `build_db.py`, and point the WSGI config to `app.py`.

3. **Local / Docker**:
   - Run `python app.py` locally on `http://127.0.0.1:5050`.
