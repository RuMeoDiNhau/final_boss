import { useMemo, useState } from "react";

export default function Predict() {
  const [form, setForm] = useState({
    sex: "1",
    bmi: "31",
    highbp: "1",
    highchol: "",
    smoker: "",
    physactivity: "",
    age: "",
    // bỏ bmi_tol vì AI logistic không dùng
  });

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const qs = useMemo(() => {
    const p = new URLSearchParams();
    Object.entries(form).forEach(([k, v]) => {
      if (v !== "" && v !== null && v !== undefined) p.set(k, v);
    });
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
          <label>
            Sex
            <select name="sex" value={form.sex} onChange={onChange}>
              <option value="0">0 - Female</option>
              <option value="1">1 - Male</option>
            </select>
          </label>

          <label>
            Age (code)
            <input name="age" value={form.age} onChange={onChange} placeholder="vd: 9" />
          </label>

          <label>
            BMI
            <input name="bmi" value={form.bmi} onChange={onChange} placeholder="31" />
          </label>

          <label>
            HighBP
            <select name="highbp" value={form.highbp} onChange={onChange}>
              <option value="">(bỏ lọc)</option>
              <option value="0">0</option>
              <option value="1">1</option>
            </select>
          </label>

          <label>
            HighChol
            <select name="highchol" value={form.highchol} onChange={onChange}>
              <option value="">(bỏ lọc)</option>
              <option value="0">0</option>
              <option value="1">1</option>
            </select>
          </label>

          <label>
            Smoker
            <select name="smoker" value={form.smoker} onChange={onChange}>
              <option value="">(bỏ lọc)</option>
              <option value="0">0</option>
              <option value="1">1</option>
            </select>
          </label>

          <label>
            PhysActivity
            <select name="physactivity" value={form.physactivity} onChange={onChange}>
              <option value="">(bỏ lọc)</option>
              <option value="0">0</option>
              <option value="1">1</option>
            </select>
          </label>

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
