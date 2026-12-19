FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 HF_HUB_DISABLE_XET=1 CG_DATA=/data OMP_NUM_THREADS=2
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir torch==2.8.0 --index-url https://download.pytorch.org/whl/cpu && pip install --no-cache-dir -r requirements.txt
COPY app ./app
RUN python -c "from app.videomae import self_test; self_test()" && rm -rf /root/.cache/huggingface
CMD ["sh","-c","exec python -m uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
