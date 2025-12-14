import express from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import  pool  from "./db.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "secret_demo";

app.use(cors({ origin: "http://localhost:5173", credentials: true }));
app.use(express.json());

// Đăng ký
app.post("/api/register", async (req, res) => {
  try {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: "Thiếu thông tin" });
    }

   
    const [rows] = await pool.query(
      "SELECT id FROM users WHERE username = ? OR email = ?",
      [username, email]
    );
    if (rows.length > 0) {
      return res.status(400).json({ message: "Username hoặc email đã tồn tại" });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await pool.query(
      "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
      [username, email, passwordHash]
    );

    return res.status(201).json({ message: "Đăng ký thành công" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Lỗi server" });
  }
});

// Đăng nhập
app.post("/api/login", async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: "Thiếu username hoặc password" });
    }

    const [rows] = await pool.query(
      "SELECT id, username, email, password_hash FROM users WHERE username = ?",
      [username]
    );

    if (rows.length === 0) {
      return res.status(400).json({ message: "Sai username hoặc password" });
    }

    const user = rows[0];

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(400).json({ message: "Sai username hoặc password" });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, email: user.email },
      JWT_SECRET,
      { expiresIn: "1h" }
    );

    res.json({ message: "Đăng nhập thành công", token });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Lỗi server" });
  }
});
// Lấy thông tin user
app.get("/api/me", async (req, res) => {
  try {
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Thiếu token" });
    }

    const token = auth.split(" ")[1];
    const payload = jwt.verify(token, JWT_SECRET);
    res.json({ user: payload });
  } catch (err) {
    return res.status(401).json({ message: "Token không hợp lệ" });
  }
});



app.get("/", (req, res) => {
  res.send("Backend OK");
});

app.get("/test-db", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT 1 AS ok");
    res.json({ message: "DB OK", rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "DB FAIL", error: err.message });
  }
});






app.get("/test-db", async (req, res) => {
  try {
    const [rows] = await pool.query("SELECT 1 AS ok");
    res.json({
      message: "Kết nối database OK",
      rows
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: "Kết nối database FAILED",
      error: err.message
    });
  }
});

// ========== API 1: Tỉ lệ tiểu đường theo giới tính ==========
app.get("/api/diabetes/by-sex", async (req, res) => {
  try {
    const sql = `
      SELECT 
        p.Sex AS sex_code,
        COUNT(*) AS total,
        SUM(f.Diabetes_binary) AS diabetes_cases,
        AVG(f.Diabetes_binary) AS diabetes_rate
      FROM fact_diabetes f
      JOIN dim_person p ON f.PersonID = p.PersonID
      GROUP BY p.Sex
      ORDER BY p.Sex
    `;
    const [rows] = await pool.query(sql);

    // map sex_code -> label
    const out = rows.map(r => ({
      sex_code: r.sex_code,
      sex: String(r.sex_code) === "1" ? "Male" : "Female",
      total: Number(r.total),
      diabetes_cases: Number(r.diabetes_cases),
      diabetes_rate: Number(r.diabetes_rate),
    }));

    res.json(out);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Query failed", error: err.message });
  }
});

// ========== API 2: Tỉ lệ tiểu đường theo BMI (gom nhóm) ==========
app.get("/api/diabetes/by-bmi", async (req, res) => {
  try {
    // Gom BMI theo bucket cho dễ nhìn (có thể đổi bucket)
    const sql = `
      SELECT
        CASE
          WHEN h.BMI < 18.5 THEN '<18.5'
          WHEN h.BMI < 25 THEN '18.5-24.9'
          WHEN h.BMI < 30 THEN '25-29.9'
          ELSE '>=30'
        END AS bmi_group,
        COUNT(*) AS total,
        AVG(f.Diabetes_binary) AS diabetes_rate
      FROM fact_diabetes f
      JOIN dim_healthstatus h ON f.HealthID = h.HealthID
      GROUP BY bmi_group
      ORDER BY
        CASE bmi_group
          WHEN '<18.5' THEN 1
          WHEN '18.5-24.9' THEN 2
          WHEN '25-29.9' THEN 3
          ELSE 4
        END
    `;
    const [rows] = await pool.query(sql);

    res.json(rows.map(r => ({
      bmi_group: r.bmi_group,
      total: Number(r.total),
      diabetes_rate: Number(r.diabetes_rate),
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Query failed", error: err.message });
  }
});

// ========== API 3: Tỉ lệ tiểu đường theo lối sống (Smoker, PhysActivity) ==========
app.get("/api/diabetes/by-lifestyle", async (req, res) => {
  try {
    const sql = `
      SELECT
        l.Smoker AS smoker,
        l.PhysActivity AS phys_activity,
        COUNT(*) AS total,
        AVG(f.Diabetes_binary) AS diabetes_rate
      FROM fact_diabetes f
      JOIN dim_lifestyle l ON f.LifeStyleID = l.LifeStyleID
      GROUP BY l.Smoker, l.PhysActivity
      ORDER BY l.Smoker, l.PhysActivity
    `;
    const [rows] = await pool.query(sql);

    res.json(rows.map(r => ({
      smoker: Number(r.smoker),           // 1=có hút, 0=không
      phys_activity: Number(r.phys_activity), // 1=có vận động, 0=không
      total: Number(r.total),
      diabetes_rate: Number(r.diabetes_rate),
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Query failed", error: err.message });
  }
});



// ========== API 4: Ước lượng nguy cơ theo input (rate từ dữ liệu thật) ==========
// GET /api/diabetes/risk?sex=1&bmi=31&highbp=1&highchol=0&smoker=1&physactivity=0
app.get("/api/diabetes/risk", async (req, res) => {
  try {
    const sex = req.query.sex;
    const bmi = req.query.bmi;
    const highbp = req.query.highbp;
    const highchol = req.query.highchol;
    const smoker = req.query.smoker;
    const physactivity = req.query.physactivity;

    // BMI: dùng khoảng +-1 để có đủ sample
    const bmiNum = Number(bmi);
    const bmiMin = Number.isFinite(bmiNum) ? bmiNum - 1 : null;
    const bmiMax = Number.isFinite(bmiNum) ? bmiNum + 1 : null;

    const conditions = [];
    const params = [];

    if (sex !== undefined) { conditions.push("p.Sex = ?"); params.push(sex); }
    if (highbp !== undefined) { conditions.push("h.HighBP = ?"); params.push(highbp); }
    if (highchol !== undefined) { conditions.push("h.HighChol = ?"); params.push(highchol); }
    if (smoker !== undefined) { conditions.push("l.Smoker = ?"); params.push(smoker); }
    if (physactivity !== undefined) { conditions.push("l.PhysActivity = ?"); params.push(physactivity); }

    if (bmiMin !== null && bmiMax !== null) {
      conditions.push("h.BMI BETWEEN ? AND ?");
      params.push(bmiMin, bmiMax);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const sql = `
      SELECT 
        COUNT(*) AS matched,
        AVG(f.Diabetes_binary) AS diabetes_rate
      FROM fact_diabetes f
      JOIN dim_person p ON f.PersonID = p.PersonID
      JOIN dim_healthstatus h ON f.HealthID = h.HealthID
      JOIN dim_lifestyle l ON f.LifeStyleID = l.LifeStyleID
      ${where}
    `;

    const [rows] = await pool.query(sql, params);
    const matched = Number(rows?.[0]?.matched || 0);
    const rate = rows?.[0]?.diabetes_rate;

    res.json({
      matched,
      diabetes_rate: rate === null ? null : Number(rate),
      note: matched === 0 ? "Không tìm thấy mẫu tương tự trong dữ liệu (hãy nới điều kiện)." : "Rate = AVG(Diabetes_binary) trên các mẫu tương tự."
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Query failed", error: err.message });
  }
});

// Ước lượng nguy cơ theo dữ liệu thật (rate = AVG(Diabetes_binary))
// Ví dụ gọi:
// /api/diabetes/risk?sex=1&age=9&bmi=31&highbp=1&highchol=1&smoker=1&physactivity=0
app.get("/api/diabetes/risk", async (req, res) => {
  try {
    // Lấy input (tùy bạn truyền cái gì thì filter cái đó)
    const {
      sex,        // 0/1
      age,        // theo mã Age trong BRFSS (1..13...)
      education,  // mã Education
      income,     // mã Income
      bmi,        // số
      highbp,     // 0/1
      highchol,   // 0/1
      smoker,     // 0/1
      physactivity,//0/1
      fruits, veggies,
      anyhealthcare, nodocbcost, cholcheck,
      diffwalk,
      genhlth, menthlth, physhlth,
      stroke, heartdiseaseorattack
    } = req.query;

    const conditions = [];
    const params = [];

    // dim_person
    if (sex !== undefined) { conditions.push("p.Sex = ?"); params.push(Number(sex)); }
    if (age !== undefined) { conditions.push("p.AgeGroup = ?"); params.push(String(age)); } // AgeGroup đang lưu Age code
    if (education !== undefined) { conditions.push("p.Education = ?"); params.push(String(education)); }
    if (income !== undefined) { conditions.push("p.Income = ?"); params.push(String(income)); }

    // dim_healthstatus
    if (highbp !== undefined) { conditions.push("h.HighBP = ?"); params.push(Number(highbp)); }
    if (highchol !== undefined) { conditions.push("h.HighChol = ?"); params.push(Number(highchol)); }
    if (genhlth !== undefined) { conditions.push("h.GenHlth = ?"); params.push(Number(genhlth)); }
    if (menthlth !== undefined) { conditions.push("h.MentHlth = ?"); params.push(Number(menthlth)); }
    if (physhlth !== undefined) { conditions.push("h.PhysHlth = ?"); params.push(Number(physhlth)); }
    if (stroke !== undefined) { conditions.push("h.Stroke = ?"); params.push(Number(stroke)); }
    if (heartdiseaseorattack !== undefined) { conditions.push("h.HeartDiseaseorAttack = ?"); params.push(Number(heartdiseaseorattack)); }

    // BMI: dùng khoảng ±1 để không bị matched=0 quá dễ
    if (bmi !== undefined && bmi !== "") {
      const bmiNum = Number(bmi);
      if (Number.isFinite(bmiNum)) {
        conditions.push("h.BMI BETWEEN ? AND ?");
        params.push(bmiNum - 1, bmiNum + 1);
      }
    }

    // dim_lifestyle
    if (smoker !== undefined) { conditions.push("l.Smoker = ?"); params.push(Number(smoker)); }
    if (physactivity !== undefined) { conditions.push("l.PhysActivity = ?"); params.push(Number(physactivity)); }
    if (fruits !== undefined) { conditions.push("l.Fruits = ?"); params.push(Number(fruits)); }
    if (veggies !== undefined) { conditions.push("l.Veggies = ?"); params.push(Number(veggies)); }
    if (diffwalk !== undefined) { conditions.push("l.DiffWalk = ?"); params.push(Number(diffwalk)); }

    // dim_healthcareaccess
    if (anyhealthcare !== undefined) { conditions.push("a.AnyHealthcare = ?"); params.push(Number(anyhealthcare)); }
    if (nodocbcost !== undefined) { conditions.push("a.NoDocbcost = ?"); params.push(Number(nodocbcost)); }
    if (cholcheck !== undefined) { conditions.push("a.CholCheck = ?"); params.push(Number(cholcheck)); }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const sql = `
      SELECT
        COUNT(*) AS matched,
        AVG(f.Diabetes_binary) AS diabetes_rate
      FROM fact_diabetes f
      JOIN dim_person p ON f.PersonID = p.PersonID
      JOIN dim_healthstatus h ON f.HealthID = h.HealthID
      JOIN dim_lifestyle l ON f.LifeStyleID = l.LifeStyleID
      JOIN dim_healthcareaccess a ON f.AccessID = a.AccessID
      ${where}
    `;

    const [rows] = await pool.query(sql, params);
    const matched = Number(rows?.[0]?.matched || 0);
    const rateRaw = rows?.[0]?.diabetes_rate;

    res.json({
      matched,
      diabetes_rate: rateRaw === null ? null : Number(rateRaw),
      diabetes_percent: rateRaw === null ? null : Math.round(Number(rateRaw) * 10000) / 100, // làm tròn 2 chữ số
      used_filters: conditions,
      note:
        matched === 0
          ? "Không có mẫu giống điều kiện. Thử bỏ bớt điều kiện hoặc chỉ nhập vài field (sex, bmi, highbp...)."
          : "Kết quả là tỉ lệ mắc (AVG Diabetes_binary) trên các mẫu trong DB thỏa điều kiện."
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Risk API failed", error: err.message });
  }
});
app.get("/api/diabetes/risk-ai", async (req, res) => {
  try {
    const payload = {
      Sex: Number(req.query.sex ?? 1),
      Age: req.query.age !== undefined ? Number(req.query.age) : undefined,
      BMI: Number(req.query.bmi ?? 31),
      HighBP: req.query.highbp !== undefined ? Number(req.query.highbp) : undefined,
      HighChol: req.query.highchol !== undefined ? Number(req.query.highchol) : undefined,
      Smoker: req.query.smoker !== undefined ? Number(req.query.smoker) : undefined,
      PhysActivity: req.query.physactivity !== undefined ? Number(req.query.physactivity) : undefined,
    };

    // bỏ các field undefined để Python khỏi khó chịu
    Object.keys(payload).forEach((k) => payload[k] === undefined && delete payload[k]);

    const r = await fetch("http://127.0.0.1:8000/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const text = await r.text(); // đọc raw trước
    if (!text) return res.status(502).json({ message: "Python returned empty response" });

    let data;
    try {
      data = JSON.parse(text);
    } catch (e) {
      return res.status(502).json({ message: "Python returned non-JSON", raw: text });
    }

    if (!r.ok) return res.status(r.status).json(data);
    return res.json(data);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "risk-ai failed", error: err.message });
  }
});



app.listen(3000, "0.0.0.0", () => {
  console.log("Server đang chạy ở http://0.0.0.0:3000");
});
