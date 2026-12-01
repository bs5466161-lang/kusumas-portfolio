import { useState } from 'react';
import { Calculator, Info, RotateCcw } from 'lucide-react';

function getBmiCategory(bmi) {
  if (bmi < 18.5) {
    return {
      label: 'Underweight',
      interpretation:
        'A BMI below 18.5 may indicate lower body weight relative to height. Consider discussing balanced, nutrient-dense meals with a qualified healthcare professional.',
    };
  }
  if (bmi < 25) {
    return {
      label: 'Normal Weight',
      interpretation:
        'A BMI between 18.5 and 24.9 falls within the standard reference range for adults. Maintaining balanced nutrition and regular physical activity supports overall wellness.',
    };
  }
  if (bmi < 30) {
    return {
      label: 'Overweight',
      interpretation:
        'A BMI between 25.0 and 29.9 is above the standard reference range. Mindful portion sizes, whole foods, and consistent movement can support long-term health.',
    };
  }
  return {
    label: 'Obese',
    interpretation:
      'A BMI of 30.0 or higher is in the obese category. Consulting a physician or registered dietitian can help create a safe, individualized wellness plan.',
  };
}

export default function BmiCalculator() {
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleCalculate = (e) => {
    e.preventDefault();
    const h = parseFloat(heightCm);
    const w = parseFloat(weightKg);

    if (!heightCm || !weightKg || Number.isNaN(h) || Number.isNaN(w)) {
      setError('Please enter valid numbers for both height (cm) and weight (kg).');
      setResult(null);
      return;
    }

    if (h < 50 || h > 260) {
      setError('Please enter a realistic height between 50 cm and 260 cm.');
      setResult(null);
      return;
    }

    if (w < 10 || w > 350) {
      setError('Please enter a realistic weight between 10 kg and 350 kg.');
      setResult(null);
      return;
    }

    setError('');
    const heightM = h / 100;
    const bmiValue = +(w / (heightM * heightM)).toFixed(1);
    const category = getBmiCategory(bmiValue);
    setResult({ bmi: bmiValue, ...category });
  };

  const handleReset = () => {
    setHeightCm('');
    setWeightKg('');
    setError('');
    setResult(null);
  };

  return (
    <section id="bmi-calculator" className="section">
      <div className="container">
        <div className="section-header">
          <span className="section-eyebrow">
            <Calculator size={15} aria-hidden="true" />
            Interactive Wellness Tool
          </span>
          <h2 className="section-title">Interactive BMI Calculator</h2>
          <p className="section-subtitle">
            Calculate your Body Mass Index (BMI) using your height in centimetres and weight in
            kilograms for general educational awareness.
          </p>
        </div>

        <div className="card bmi-wrapper">
          <form onSubmit={handleCalculate} noValidate>
            <div className="form-group">
              <label htmlFor="bmi-height" className="form-label">
                Height (cm)
              </label>
              <input
                id="bmi-height"
                type="number"
                min="50"
                max="260"
                step="0.1"
                placeholder="e.g., 162"
                className="form-input"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label htmlFor="bmi-weight" className="form-label">
                Weight (kg)
              </label>
              <input
                id="bmi-weight"
                type="number"
                min="10"
                max="350"
                step="0.1"
                placeholder="e.g., 58"
                className="form-input"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
              />
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '18px' }}>
              <button type="submit" className="btn btn-primary">
                <Calculator size={16} aria-hidden="true" />
                Calculate BMI
              </button>
              {result && (
                <button type="button" className="btn btn-secondary" onClick={handleReset}>
                  <RotateCcw size={16} aria-hidden="true" />
                  Calculate Again
                </button>
              )}
            </div>
          </form>

          <div className="bmi-result-box" aria-live="polite">
            {result ? (
              <>
                <span className="section-eyebrow" style={{ marginBottom: '4px' }}>
                  Your Estimated BMI
                </span>
                <div className="bmi-score">{result.bmi}</div>
                <div
                  style={{
                    display: 'inline-block',
                    padding: '5px 12px',
                    borderRadius: '999px',
                    backgroundColor: 'var(--sage-light)',
                    color: 'var(--forest)',
                    fontWeight: 700,
                    fontSize: '0.88rem',
                    marginBottom: '12px',
                  }}
                >
                  Category: {result.label}
                </div>
                <p style={{ margin: 0, color: 'var(--charcoal)', fontSize: '0.94rem' }}>
                  {result.interpretation}
                </p>
              </>
            ) : (
              <div>
                <h3 style={{ margin: '0 0 8px', color: 'var(--forest)' }}>
                  Ready to Check Your BMI
                </h3>
                <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.94rem' }}>
                  Enter your height in centimetres and weight in kilograms, then click{' '}
                  <strong>Calculate BMI</strong> to view your result and general educational
                  interpretation.
                </p>
              </div>
            )}

            <div className="disclaimer-box" style={{ display: 'flex', gap: '8px', alignItems: 'flex-start' }}>
              <Info size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                <strong>Disclaimer:</strong> BMI is a general screening measure and not a medical
                diagnosis. It does not account for muscle mass, body composition, age, or
                individual clinical factors.
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
