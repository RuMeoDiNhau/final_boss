Lưu ý: tui dùng wsl nha

Tại thư mục root của project:

python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
--------------------
Sau đó chạy backend AI(chỗ có phần venv nha):

uvicorn ml_api:app --host 0.0.0.0 --port 8000
test nhanh vào: http://localhost:8000/docs 
thấy ok là được
------------------
Mở terminal mới, vào backend:

cd web/backend
npm install
npm run dev
--------------------
Mở terminal mới, vào frontend:

cd web/frontend
npm install
npm run dev