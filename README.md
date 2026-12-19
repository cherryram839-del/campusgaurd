# CampusGuard

Next.js campus reporting, security dashboard and FastAPI video analysis prototype. This repository contains code only. Uploading it does not provision infrastructure or enable incident reporting. Use consented test clips only.

## Local setup without paid hosting

Use Python 3.12 x64 and Node.js 22. From backend/ in PowerShell run the following. The first startup downloads PyTorch and the VideoMAE checkpoint and checks its two output labels. Use a private password of at least 16 characters. Keep the server bound to loopback.

~~~powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install torch==2.8.0 --index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:CG_DATA = Join-Path $PWD 'storage'
$env:CG_SITE_URL = 'http://127.0.0.1:3000'
$env:CG_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('',(Read-Host 'Security password' -AsSecureString)).Password
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
~~~

In another PowerShell terminal from frontend/ run npm.cmd install and then npm.cmd run dev. Open http://127.0.0.1:3000. Sign into security, set the campus centre, then test reporting. CCTV clips should be 3–30 seconds, H.264 MP4 under 18 MB. Analysis covers up to 30 seconds. Two adjacent high scores trigger a possible fight alert. Human review is required. Scores are not accuracy estimates. No independent campus validation has been performed.

## Optional cloud deployment

Hosting and storage may incur charges. No infrastructure is provisioned automatically. Deploy backend/ with Docker, a single worker and a persistent writable volume at /data for SQLite and media. Configure CG_SITE_URL as the exact HTTPS frontend origin, CG_ADMIN_PASSWORD as a secret and CG_DATA=/data. Check /model-health. Model weights are downloaded during the image build from https://huggingface.co/lmazzon70/videomae-base-short-finetuned-ssv2-finetuned-rwf2000-epochs8-batch8 .
Deploy frontend/ as a Next.js project with CAMPUS_API_ORIGIN set to the backend HTTPS origin without /api. Verify /api/model-health, sign-in, location checks and uploads before use. The local development defaults do not enable public production builds without configuration.

Never commit credentials, private incident reports, location data, video, model weights or runtime databases. Sessions are in memory. Before real use, add rate limits, file scanning, data retention and backup controls. Browser location can be spoofed. Dispatch status does not contact responders.
