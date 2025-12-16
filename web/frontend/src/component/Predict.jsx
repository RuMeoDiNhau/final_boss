import { useMemo, useState } from "react";
import Suggestions from "./Suggestions";  

const BIN = [
  { value: "", label: "(bỏ lọc)" },
  { value: "0", label: "0" },
  { value: "1", label: "1" },
];

const FIELDS = [
  { name: "sex", label: "Sex", type: "select", options: [
    { value: "", label: "(bỏ lọc)" },
    { value: "0", label: "0 - Female" },
    { value: "1", label: "1 - Male" },
  ]},
  { name: "age_real", label: "Tuổi", type: "input", placeholder: "vd: 23" },

  { name: "education", label: "Education (code)", type: "input", placeholder: "1..6" },
  { name: "income", label: "Income (code)", type: "input", placeholder: "1..8" },

  { name: "bmi", label: "BMI", type: "input", placeholder: "vd: 31" },
  { name: "highbp", label: "HighBP", type: "select", options: BIN },
  { name: "highchol", label: "HighChol", type: "select", options: BIN },
  { name: "cholcheck", label: "CholCheck", type: "select", options: BIN },

  { name: "smoker", label: "Smoker", type: "select", options: BIN },
  { name: "stroke", label: "Stroke", type: "select", options: BIN },
  { name: "heartdiseaseorattack", label: "HeartDiseaseorAttack", type: "select", options: BIN },
  { name: "physactivity", label: "PhysActivity", type: "select", options: BIN },
  { name: "fruits", label: "Fruits", type: "select", options: BIN },
  { name: "veggies", label: "Veggies", type: "select", options: BIN },
  { name: "hvyalcoholconsump", label: "HvyAlcoholConsump", type: "select", options: BIN },
  { name: "anyhealthcare", label: "AnyHealthcare", type: "select", options: BIN },
  { name: "nodocbccost", label: "NoDocbcCost", type: "select", options: BIN },

  { name: "genhlth", label: "GenHlth (1..5)", type: "input", placeholder: "1..5" },
  { name: "menthlth", label: "MentHlth (0..30)", type: "input", placeholder: "0..30" },
  { name: "physhlth", label: "PhysHlth (0..30)", type: "input", placeholder: "0..30" },
  { name: "diffwalk", label: "DiffWalk", type: "select", options: BIN },
];
function ageToCode(age) {
  const a = Number(age);
  if (!Number.isFinite(a)) return "";
  if (a < 18) return ""; 
  if (a <= 24) return 1;
  if (a <= 29) return 2;
  if (a <= 34) return 3;
  if (a <= 39) return 4;
  if (a <= 44) return 5;
  if (a <= 49) return 6;
  if (a <= 54) return 7;
  if (a <= 59) return 8;
  if (a <= 64) return 9;
  if (a <= 69) return 10;
  if (a <= 74) return 11;
  if (a <= 79) return 12;
  return 13; // >= 80
}

export default function Predict() {
  const [form, setForm] = useState(() => {
  const init = {};
  FIELDS.forEach(f => init[f.name] = "");
  init.age_real = "";  
  init.sex = "1";
  init.bmi = "31";
  init.highbp = "1";
  return init;
});


  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const qs = useMemo(() => {
  const p = new URLSearchParams();

  Object.entries(form).forEach(([k, v]) => {
    if (k === "age_real") return; // không gửi tuổi thật
    if (v !== "" && v !== null && v !== undefined) p.set(k, v);
  });

  if (form.age_real !== "") {
    const code = ageToCode(form.age_real);
    if (code !== "") p.set("age", String(code));
  }

  return p.toString();
}, [form]);



  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      // GỌI AI
      const res = await fetch(`/api/diabetes/risk-ai?${qs}`);
      const data = await res.json();

      console.log("AI response =", data);
console.log("QS sent =", qs);


const probability = data?.ai_probability; 
console.log("prob=", probability, "token=", localStorage.getItem("token"));
if (typeof probability === "number") {
  const token = localStorage.getItem("token");
  if (token) {
    await fetch("http://localhost:3000/api/history", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
  // ====== 21 biến ======
  sex: form.sex === "" ? null : Number(form.sex),

  // age: backend muốn code 1..13
  age: form.age_real === "" ? null : Number(ageToCode(form.age_real)),

  bmi: form.bmi === "" ? null : Number(form.bmi),
  highbp: form.highbp === "" ? null : Number(form.highbp),
  highchol: form.highchol === "" ? null : Number(form.highchol),
  cholcheck: form.cholcheck === "" ? null : Number(form.cholcheck),

  smoker: form.smoker === "" ? null : Number(form.smoker),
  stroke: form.stroke === "" ? null : Number(form.stroke),
  heartdiseaseorattack:
    form.heartdiseaseorattack === "" ? null : Number(form.heartdiseaseorattack),

  physactivity: form.physactivity === "" ? null : Number(form.physactivity),
  fruits: form.fruits === "" ? null : Number(form.fruits),
  veggies: form.veggies === "" ? null : Number(form.veggies),
  hvyalcoholconsump:
    form.hvyalcoholconsump === "" ? null : Number(form.hvyalcoholconsump),

  anyhealthcare: form.anyhealthcare === "" ? null : Number(form.anyhealthcare),
  nodocbccost: form.nodocbccost === "" ? null : Number(form.nodocbccost),

  genhlth: form.genhlth === "" ? null : Number(form.genhlth),
  menthlth: form.menthlth === "" ? null : Number(form.menthlth),
  physhlth: form.physhlth === "" ? null : Number(form.physhlth),

  diffwalk: form.diffwalk === "" ? null : Number(form.diffwalk),

  education: form.education === "" ? null : Number(form.education),
  income: form.income === "" ? null : Number(form.income),

  // ====== kết quả ======
  risk_prob: probability,
  risk_label: probability >= 0.6 ? "High" : probability >= 0.3 ? "Medium" : "Low",
}),

    });
  }
}




      if (!res.ok) throw new Error(data?.error || data?.message || "Request failed");
      setResult(data);
    } catch (err) {
      setError(err.message || "Error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2>Dự đoán nguy cơ tiểu đường (AI)</h2>
      <p style={{ opacity: 0.8 }}>
        Nhập vài thông tin cơ bản → backend Python (Logistic Regression) trả về <b>xác suất</b> mắc tiểu đường.
      </p>

      <form onSubmit={onSubmit}>
        <div style={{ display: "grid", gap: 10, maxWidth: 520 }}>
  {FIELDS.map((f) => (
    <label key={f.name}>
      {f.label}
      {f.type === "select" ? (
        <select name={f.name} value={form[f.name]} onChange={onChange}>
          {f.options.map((op) => (
            <option key={op.value} value={op.value}>{op.label}</option>
          ))}
        </select>
      ) : (
        <input
  name={f.name}
  value={form[f.name]}
  onChange={onChange}
  placeholder={f.placeholder || ""}
/>


      )}
    </label>
  ))}

  <button type="submit" disabled={loading}>
    {loading ? "Đang tính..." : "Tính nguy cơ"}
  </button>
</div>

      </form>

      <div style={{ marginTop: 12, opacity: 0.75 }}>
        URL gọi: <code>/api/diabetes/risk-ai?{qs}</code>
      </div>

      {error && <div style={{ marginTop: 12 }}>❌ {error}</div>}

      {result && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontSize: 18 }}>
            <b>Nguy cơ mắc tiểu đường (AI):</b>
            <Suggestions form={form} probability={result?.ai_probability} />

          </div>

          <div style={{ fontSize: 32, fontWeight: "bold", marginTop: 6 }}>
            {result.ai_percent ?? "null"} %
          </div>

          <div style={{ opacity: 0.75, marginTop: 6 }}>
            Xác suất (ai_probability):{" "}
            {result.ai_probability === null || result.ai_probability === undefined
              ? "null"
              : Number(result.ai_probability).toFixed(4)}
          </div>

          <details style={{ marginTop: 10 }}>
            <summary>Debug JSON</summary>
            <pre style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(result, null, 2)}</pre>
          </details>
        </div>
      )}
    </div>
  );
}
