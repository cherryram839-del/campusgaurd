FROM python:3.12-slim
ENV PYTHONUNBUFFERED=1 HF_HUB_DISABLE_XET=1 OMP_NUM_THREADS=2 CG_DATA=/tmp/campusguard CG_SITE_URL=https://campusguard-khaki.vercel.app HOME=/home/user
RUN useradd -m -u 1000 user
WORKDIR /home/user
ADD --chown=1000:1000 https://github.com/cherryram839-del/campusgaurd/archive/d4f0d1a02fbe89a5d1711cb2347dbda321671afd.tar.gz /tmp/source.tar.gz
RUN tar -xzf /tmp/source.tar.gz --strip-components=1 && rm /tmp/source.tar.gz && chown -R user:user /home/user
WORKDIR /home/user/backend
RUN pip install --no-cache-dir torch==2.8.0 --index-url https://download.pytorch.org/whl/cpu && pip install --no-cache-dir -r requirements.txt
USER user
RUN python -c "from app.videomae import self_test; self_test()" && rm -rf /home/user/.cache/huggingface
EXPOSE 7860
CMD ["python","-m","uvicorn","app.main:app","--host","0.0.0.0","--port","7860","--workers","1"]
