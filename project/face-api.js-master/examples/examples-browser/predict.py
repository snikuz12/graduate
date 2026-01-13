import io
import base64
from flask import Flask, render_template, jsonify, request
from PIL import Image
import torch
from torchvision import transforms, models
import torch.nn as nn
from flask_cors import CORS
import psycopg2

app = Flask(__name__)
CORS(app)

# 데이터베이스 설정 정보
hostname = 'localhost'
database = 'student_db'
username = 'snikuz'
password = 'hwang135'
port_id = 5432

# 데이터베이스에서 학생 이름을 가져오는 함수
def get_class_names_from_db():
    class_names = []
    try:
        # 데이터베이스 연결
        conn = psycopg2.connect(
            host=hostname,
            dbname=database,
            user=username,
            password=password,
            port=port_id
        )
        # 커서 생성
        cur = conn.cursor()
        # students 테이블에서 모든 학생의 이름을 가져옴
        cur.execute("SELECT name FROM students")
        # 모든 결과를 class_names 리스트에 저장
        class_names = [row[0] for row in cur.fetchall()]
        # 커서와 연결 종료
        cur.close()
        conn.close()
    except Exception as e:
        print(f"Database error: {e}")
    return class_names

# 디바이스 설정
device = torch.device("cuda" if torch.cuda.is_available() else "cpu")

# 모델 및 필요한 설정 로드
model_path = 'D:/graduate/model/model.pth'
model = models.resnet34()
num_features = model.fc.in_features
model.fc = nn.Linear(num_features, 4)  # 모델의 출력 레이어를 올바른 클래스 수로 조정해야 할 수도 있음
model.load_state_dict(torch.load(model_path, map_location=device))
model.to(device)
model.eval()

# 데이터베이스에서 class_names 리스트를 가져옴
class_names = get_class_names_from_db()

# 이미지 변환 함수
def transform_image(image):
    transformations = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
    ])
    return transformations(image).unsqueeze(0)

# 이미지를 읽어 결과를 반환하는 함수
def get_prediction(image_bytes):
    image = Image.open(io.BytesIO(image_bytes))
    transformed_image = transform_image(image).to(device)
    with torch.no_grad():
        outputs = model(transformed_image)
        _, preds = torch.max(outputs, 1)
    return class_names[preds[0]]

@app.route('/predict', methods=['POST'])
def predict():
    if request.method == 'POST':
        image_data = request.form['image']
        header, encoded = image_data.split(",", 1)
        data = base64.b64decode(encoded)
        predicted_name = get_prediction(image_bytes=data)
        return jsonify({'predictedName': predicted_name})

@app.route('/', methods=['GET'])
def attendance():
    return render_template('attendance.html')

if __name__ == '__main__':
    app.run(debug=True)
