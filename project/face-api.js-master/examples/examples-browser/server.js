const express = require('express');
const bodyParser = require('body-parser');
const path = require('path');
const { get } = require('request');
const { Pool } = require('pg');
const { spawn, exec } = require('child_process');
const app = express();
const session = require('express-session');
const cookieParser = require('cookie-parser');


const pool = new Pool({
  user: 'snikuz',
  host: 'localhost',
  database: 'student_db',
  password: 'hwang135',
  port: 5432,
});

pool.query('SELECT NOW()', (err, res) => {
  console.log(err, res);
});

app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ limit: '50mb', extended: true }));
app.use(cookieParser());
const viewsDir = path.join(__dirname, 'views');
app.use(express.static(viewsDir));
app.use(express.static(path.join(__dirname, './public')));
app.use(express.static(path.join(__dirname, '../images')));
app.use(express.static(path.join(__dirname, '../media')));
app.use(express.static(path.join(__dirname, '../../weights')));
app.use(express.static(path.join(__dirname, '../../dist')));

// 정적 파일 경로 설정 후, 기본 페이지 및 페이지 라우트들 설정
app.get('/', (req, res) => res.redirect('/login'));
app.get('/webcam_face_landmark_detection', (req, res) => res.sendFile(path.join(viewsDir, 'webcamfaceLandmarkDetection.html')));
app.get('/personal_Information', (req, res) => res.sendFile(path.join(viewsDir, 'personalInformation.html')));
app.get('/login', (req, res) => res.sendFile(path.join(viewsDir, 'login.html')));
app.get('/attendance', (req, res) => res.sendFile(path.join(viewsDir, 'attendance.html')));

// 이 라우트는 정적 파일 경로 설정 후에 오도록 위치 조정
app.get('/webcam_face_landmark_detection/:student_number', (req, res) => {
  const student_number = req.params.student_number;
  const { id } = req.query;
  console.log("Student Number:", student_number, "ID:", id);
  res.sendFile(path.join(viewsDir, 'webcamFaceLandmarkDetection.html'));
});



// '/personal_information' 엔드포인트 처리
app.post('/personal_information', async (req, res) => {
  const { student_number, name, password } = req.body;

  if (student_number && name && password) {
    try {
      await pool.query('INSERT INTO students(student_number, name, password, created_at) VALUES($1, $2, $3, NOW())', [student_number, name, password]);

      // 학생 번호가 제대로 전달되었을 때, 다른 엔드포인트로 리다이렉트합니다.
      res.redirect(`/webcam_face_landmark_detection/${student_number}`);
    } catch (error) {
      res.status(500).send("Database error: " + error.message);
    }
  } else {
    res.status(400).send("Student number, name, and password are required");
  }
});

app.post('/login-check', async (req, res) => {
  const { student_number, password } = req.body;
  try {
    const result = await pool.query(`
      SELECT * FROM students 
      WHERE student_number = $1 AND password = $2
    `, [student_number, password]);

    if (result.rows.length > 0) {
      const user = result.rows[0];
      // 응답 JSON에 사용자의 이름을 포함시킵니다.
      res.json({ success: true, name: user.name });
    } else {
      res.json({ success: false });
    }
  } catch (err) {
    res.status(500).send('Error during login check: ' + err.toString());
  }
});

// photo.py 스크립트를 실행하는 함수
function runPhotoScript(student_number, callback) {
  const pythonProcess = spawn('python', ['./photo.py', student_number]);
  let dataString = '';

  pythonProcess.stdout.on('data', (data) => {
    dataString += data.toString();
  });

  pythonProcess.stderr.on('data', (data) => {
    console.error(`stderr: ${data}`);
  });

  pythonProcess.on('close', (code) => {
    console.log(`photo.py script exited with code ${code}`);
    callback(dataString);
  });
}


app.post('/webcam_face_landmark_detection/:student_number/run_photo_script', (req, res) => {
  const student_number = req.params.student_number;

  // runPhotoScript 함수 사용
  runPhotoScript(student_number, (output) => {
    if (output.includes("Successfully uploaded")) {
      res.json({ message: output });
    } else {
      res.status(500).send('Error executing photo.py');
    }
  });
});

// 출석 정보를 업데이트하는 엔드포인트
app.post('/update_attendance', async (req, res) => {
  const { name, result } = req.body; // 요청 본문에서 이름과 출석 결과를 추출합니다.
  try {
    // 데이터베이스에 출석 데이터를 삽입하거나 업데이트합니다.
    await pool.query('INSERT INTO attendance(name, result, date) VALUES($1, $2, NOW()) ON CONFLICT (name) DO UPDATE SET result = $2, date = NOW()', [name, result]);
    res.json({ message: 'Attendance updated successfully' });
  } catch (err) {
    res.status(500).send('Database error: ' + err.message);
  }
});

app.listen(3000, () => console.log('Listening on port 3000!'));

function request(url, returnBuffer = true, timeout = 10000) {
  return new Promise(function (resolve, reject) {
    const options = Object.assign(
      {},
      {
        url,
        isBuffer: true,
        timeout,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 6.1; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/65.0.3325.181 Safari/537.36'
        }
      },
      returnBuffer ? { encoding: null } : {}
    );

    get(options, function (err, res) {
      if (err) return reject(err);
      return resolve(res);
    });
  });
}
