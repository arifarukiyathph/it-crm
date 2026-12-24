# IT Business CRM
## Frontend
    cd frontend
    npm install
    npm run dev
## Backend
    cd backend
    python -m venv .venv
    .venv\Scripts\activate        # Windows
    pip install -r requirements.txt
    python run.py                 # http://localhost:5000/api/health
## Deploy frontend on Vercel
Push to GitHub, import the repo, set Root Directory to `frontend`, deploy.
## Switch to the real API later
Set VITE_USE_MOCK=false and VITE_API_URL=https://your-backend/api, then redeploy.
