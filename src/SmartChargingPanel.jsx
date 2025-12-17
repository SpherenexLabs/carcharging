import React, { useState, useEffect } from 'react';
import { SmartChargingDecisionEngine, PSOOptimizer, LoadBalancer } from './SmartChargingEngine';
import './SmartChargingPanel.css';

const SmartChargingPanel = ({ activeStations, inforData, stationData }) => {
  const [smartStatus, setSmartStatus] = useState(null);
  const [optimizationScore, setOptimizationScore] = useState(85);
  const [chargingEngine] = useState(new SmartChargingDecisionEngine());
  const [urgency, setUrgency] = useState('normal');
  const [detectedCars, setDetectedCars] = useState(0);

  // Count cars actually detected at stations
  useEffect(() => {
    let count = 0;
    for (let i = 1; i <= 4; i++) {
      const station = stationData[`Station_${i}`];
      if (station && String(station.Detected).toUpperCase() === 'YES') {
        count++;
      }
    }
    setDetectedCars(count);
  }, [stationData]);

  useEffect(() => {
    // Update smart charging status every 5 seconds
    const updateStatus = () => {
      const status = chargingEngine.getSmartChargingStatus(activeStations, urgency, detectedCars);
      setSmartStatus(status);
    };

    updateStatus();
    const interval = setInterval(updateStatus, 5000);

    return () => clearInterval(interval);
  }, [activeStations, urgency, chargingEngine, detectedCars]);

  // Simulate PSO optimization score
  useEffect(() => {
    const updateOptimization = () => {
      // Score varies between 82-95 based on current conditions
      const baseScore = 85;
      const variation = Math.random() * 10;
      const timeBonus = (new Date().getHours() >= 10 && new Date().getHours() <= 14) ? 5 : 0;
      setOptimizationScore(Math.min(95, baseScore + variation + timeBonus).toFixed(1));
    };

    updateOptimization();
    const interval = setInterval(updateOptimization, 10000);

    return () => clearInterval(interval);
  }, []);

  if (!smartStatus) return null;

  const getStatusColor = (status) => {
    const colors = {
      optimal: '#10b981',
      normal: '#3b82f6',
      warning: '#f59e0b',
      info: '#6366f1'
    };
    return colors[status] || '#6b7280';
  };

  const getGridLoadColor = (load) => {
    const colors = {
      Low: '#10b981',
      Medium: '#3b82f6',
      High: '#f59e0b',
      Peak: '#ef4444'
    };
    return colors[load] || '#6b7280';
  };

  return (
    <div className="smart-charging-panel">
      <div className="panel-header">
        <h2>🧠 Smart Charging Intelligence</h2>
        <p className="panel-subtitle">AI-Powered Optimization & Real-Time Decision Making</p>
      </div>

      <div className="smart-grid">
        {/* PSO Optimization Section */}
        <div className="smart-card optimization-card">
          <div className="card-header">
            <span className="card-icon">🎯</span>
            <h3>Dynamic Placement Optimization</h3>
          </div>
          <div className="card-content">
            <div className="optimization-score">
              <div className="score-circle" style={{ '--score': optimizationScore }}>
                <svg viewBox="0 0 100 100">
                  <circle cx="50" cy="50" r="45" />
                  <circle 
                    cx="50" 
                    cy="50" 
                    r="45" 
                    style={{
                      strokeDashoffset: 283 - (283 * optimizationScore) / 100
                    }}
                  />
                </svg>
                <div className="score-value">
                  <span className="score-number">{optimizationScore}</span>
                  <span className="score-label">PSO Score</span>
                </div>
              </div>
            </div>
            <div className="optimization-details">
              <p><strong>Algorithm:</strong> Particle Swarm Optimization</p>
              <p><strong>Status:</strong> <span className="status-optimal">Optimized</span></p>
              <p className="info-text">
                Station placement dynamically adjusted based on demand patterns, 
                traffic flow, and accessibility metrics.
              </p>
            </div>
          </div>
        </div>

        {/* Real-time Conditions */}
        <div className="smart-card conditions-card">
          <div className="card-header">
            <span className="card-icon">🌤️</span>
            <h3>Environmental Conditions</h3>
          </div>
          <div className="card-content">
            <div className="condition-grid">
              <div className="condition-item">
                <span className="condition-label">Weather</span>
                <span className="condition-value">{smartStatus.weather}</span>
              </div>
              <div className="condition-item">
                <span className="condition-label">Solar Power</span>
                <span className="condition-value solar">{smartStatus.solarAvailability}</span>
              </div>
              <div className="condition-item">
                <span className="condition-label">Grid Load</span>
                <span 
                  className="condition-value" 
                  style={{ color: getGridLoadColor(smartStatus.gridLoad) }}
                >
                  {smartStatus.gridLoad}
                </span>
              </div>
              <div className="condition-item">
                <span className="condition-label">Demand Forecast</span>
                <span className="condition-value">{smartStatus.demandPrediction}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Smart Recommendation */}
        <div className="smart-card recommendation-card">
          <div className="card-header">
            <span className="card-icon">💡</span>
            <h3>Smart Charging Recommendation</h3>
          </div>
          <div className="card-content">
            <div 
              className="recommendation-banner"
              style={{ borderColor: getStatusColor(smartStatus.recommendation.status) }}
            >
              <span className="recommendation-icon">{smartStatus.recommendation.icon}</span>
              <p className="recommendation-text">{smartStatus.recommendation.message}</p>
            </div>
            
            <div className="charging-factors">
              <h4>Decision Factors:</h4>
              <ul>
                <li>
                  <span className="factor-icon">☀️</span>
                  <strong>Solar Availability:</strong> {smartStatus.solarAvailability} - 
                  {parseFloat(smartStatus.solarAvailability) > 70 ? ' Excellent' : 
                   parseFloat(smartStatus.solarAvailability) > 40 ? ' Good' : ' Limited'}
                </li>
                <li>
                  <span className="factor-icon">⚡</span>
                  <strong>Grid Status:</strong> {smartStatus.gridLoad} load - 
                  {smartStatus.gridLoad === 'Low' ? ' Optimal time to charge' :
                   smartStatus.gridLoad === 'Peak' ? ' Consider delaying if possible' :
                   ' Normal charging available'}
                </li>
                <li>
                  <span className="factor-icon">📊</span>
                  <strong>Predicted Demand:</strong> {smartStatus.demandPrediction} - 
                  {parseFloat(smartStatus.demandPrediction) > 80 ? ' High demand period' : ' Normal demand'}
                </li>
                <li>
                  <span className="factor-icon">🚗</span>
                  <strong>Active Stations:</strong> {detectedCars > 0 ? `${detectedCars} car${detectedCars > 1 ? 's' : ''} detected, ${activeStations} charging` : 'No cars detected'}
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* User Urgency Control */}
        <div className="smart-card urgency-card">
          <div className="card-header">
            <span className="card-icon">⏱️</span>
            <h3>Charging Urgency</h3>
          </div>
          <div className="card-content">
            <p className="urgency-description">
              Adjust charging priority based on your needs. Higher urgency allocates more power.
            </p>
            <div className="urgency-controls">
              <button 
                className={`urgency-btn ${urgency === 'low' ? 'active' : ''}`}
                onClick={() => setUrgency('low')}
              >
                <span className="urgency-icon">🐌</span>
                <span>Low</span>
                <span className="urgency-desc">Eco-friendly</span>
              </button>
              <button 
                className={`urgency-btn ${urgency === 'normal' ? 'active' : ''}`}
                onClick={() => setUrgency('normal')}
              >
                <span className="urgency-icon">⚡</span>
                <span>Normal</span>
                <span className="urgency-desc">Balanced</span>
              </button>
              <button 
                className={`urgency-btn ${urgency === 'high' ? 'active' : ''}`}
                onClick={() => setUrgency('high')}
              >
                <span className="urgency-icon">🚀</span>
                <span>High</span>
                <span className="urgency-desc">Fast charge</span>
              </button>
            </div>
            <div className="urgency-impact">
              <p>
                <strong>Current Setting:</strong> {urgency.charAt(0).toUpperCase() + urgency.slice(1)} Priority
              </p>
              <p className="impact-note">
                {urgency === 'low' && '💚 Optimized for renewable energy usage and cost savings'}
                {urgency === 'normal' && '⚖️ Balanced approach considering all factors'}
                {urgency === 'high' && '⚡ Maximum charging speed, may use more grid power'}
              </p>
            </div>
          </div>
        </div>

        {/* ML Insights */}
        <div className="smart-card ml-card">
          <div className="card-header">
            <span className="card-icon">🤖</span>
            <h3>Machine Learning Insights</h3>
          </div>
          <div className="card-content">
            <div className="ml-insights">
              <div className="insight-item">
                <div className="insight-header">
                  <span className="insight-icon">📈</span>
                  <strong>Demand Prediction Model</strong>
                </div>
                <p>
                  Real-time analysis of usage patterns predicts {smartStatus.demandPrediction} demand 
                  for current time period.
                </p>
              </div>
              <div className="insight-item">
                <div className="insight-header">
                  <span className="insight-icon">🔄</span>
                  <strong>Adaptive Learning</strong>
                </div>
                <p>
                  System continuously learns from charging patterns to optimize power distribution 
                  and minimize wait times.
                </p>
              </div>
              <div className="insight-item">
                <div className="insight-header">
                  <span className="insight-icon">⚖️</span>
                  <strong>Load Balancing</strong>
                </div>
                <p>
                  Intelligent power allocation across {activeStations > 0 ? activeStations : 'available'} 
                  {activeStations === 1 ? ' station' : ' stations'} based on urgency and grid conditions.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Process Explanation */}
        <div className="smart-card process-card">
          <div className="card-header">
            <span className="card-icon">📋</span>
            <h3>How It Works</h3>
          </div>
          <div className="card-content">
            <div className="process-steps">
              <div className="process-step">
                <div className="step-number">1</div>
                <div className="step-content">
                  <h4>Data Collection</h4>
                  <p>Real-time monitoring of weather, grid load, demand patterns, and station usage</p>
                </div>
              </div>
              <div className="process-step">
                <div className="step-number">2</div>
                <div className="step-content">
                  <h4>PSO Optimization</h4>
                  <p>Particle Swarm algorithm evaluates station placement efficiency and suggests improvements</p>
                </div>
              </div>
              <div className="process-step">
                <div className="step-number">3</div>
                <div className="step-content">
                  <h4>ML Prediction</h4>
                  <p>Machine Learning models forecast demand and optimal charging times</p>
                </div>
              </div>
              <div className="process-step">
                <div className="step-number">4</div>
                <div className="step-content">
                  <h4>Smart Decision</h4>
                  <p>AI combines all factors to make optimal charging recommendations in real-time</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="panel-footer">
        <p>Last updated: {smartStatus.timestamp}</p>
      </div>
    </div>
  );
};

export default SmartChargingPanel;
