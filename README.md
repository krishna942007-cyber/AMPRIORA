# AMPRIORA — Student Career Trajectory Platform

🌐 **Live Website:** [https://ampriora.onrender.com](https://ampriora.onrender.com)

AMPRIORA is a multi-domain student career readiness and mentor verification platform across **Tech, Banking, Sports, and Dance & Arts** featuring Resume Extraction, Career Goal Roadmaps, Verified Skill Tests, Interview Practice, 48-Hour Mini Projects, AI Resume Builder, and Digital QR Portfolios.

## Prerequisites
- **Python 3.10+**
- **MySQL Server 8+** running locally on `127.0.0.1:3306`

## Quick Setup (Windows PowerShell)

1. **Install Python dependencies:**
   ```powershell
   cd backend
   pip install -r requirements.txt
   ```

2. **Configure MySQL & Optional AI Keys (Gemini / Groq / xAI Grok):**
   ```powershell
   python setup_env.py
   ```
   *(Enter your local MySQL root password when prompted. Gemini and Groq/Grok keys are optional — Smart Local Coach works offline too.)*

3. **Start the backend & website server:**
   ```powershell
   python run_server.py
   ```

4. **Open AMPRIORA in Chrome / Edge:**
   Visit `http://127.0.0.1:8000/`

## Verify Setup (Optional)
```powershell
python test_backend.py
```
