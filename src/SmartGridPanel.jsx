import React, { useState, useEffect } from 'react';
import { EnergyFlowOptimizer } from './SmartGridEngine';
import './SmartGridPanel.css';

const SmartGridPanel = ({ inforData, stationData }) => {
  const [optimizer] = useState(new EnergyFlowOptimizer());
  const [gridStatus, setGridStatus] = useState(null);
  const [activeStations, setActiveStations] = useState(0);

  // Count active charging stations
  useEffect(() => {
    let count = 0;
    for (let i = 1; i <= 4; i++) {
      const station = stationData[`Station_${i}`];
      if (station && station.Charging === '1') {
        count++;
      }
    }
    setActiveStations(count);
  }, [stationData]);

  // Update grid integration status
  useEffect(() => {
    const updateStatus = () => {
      const status = optimizer.getGridIntegrationStatus(inforData, activeStations);
      setGridStatus(status);
    };

    updateStatus();
    const interval = setInterval(updateStatus, 5000); // Update every 5 seconds

    return () => clearInterval(interval);
  }, [optimizer, inforData, activeStations]);

  if (!gridStatus) return null;

  const getHealthColor = (status) => {
    if (status === 'Healthy' || status === 'Optimal') return '#10b981';
    if (status === 'Good' || status === 'Stressed') return '#f59e0b';
    return '#ef4444';
  };

  const getDirectiveColor = (action) => {
    if (action === 'maximize_charging') return '#10b981';
    if (action === 'reduce_load') return '#ef4444';
    return '#3b82f6';
  };

  // Check if source is Solar or Grid
  const isGridSource = inforData?.Source?.toLowerCase() === 'grid';
  const isSolarSource = inforData?.Source?.toLowerCase() === 'solar';
  
  // Check if any station is currently charging
  const isCharging = activeStations > 0;
  
  // Show all cards if charging is active OR if grid source is active
  const showAllCards = isCharging || isGridSource;

  return (
    <div className="smart-grid-panel">
      <div className="grid-header">
        <h2>🔌 Smart Grid Integration</h2>
        <p className="grid-subtitle">
          {showAllCards ? 'Real-Time Grid Communication & Energy Storage Management' : 
           isSolarSource ? 'Solar Energy System Status' : 'Energy System Status'}
        </p>
      </div>

      <div className="grid-layout">
        {/* Grid Communication Status */}
        <div className="grid-card communication-card">
          <div className="card-header">
            <span className="card-icon">{showAllCards ? '📡' : '☀️'}</span>
            <h3>{showAllCards ? 'Grid Communication' : 'Solar System Status'}</h3>
          </div>
          <div className="card-content">
            <div className={`comm-status-badge ${showAllCards ? 'connected' : 'solar-active'}`}>
              <span className="status-indicator"></span>
              <span>{showAllCards ? 'Connected to Smart Grid' : 'Solar Energy Active'}</span>
            </div>
            
            {showAllCards && (
              <>
                <div className="comm-details">
                  <div className="comm-item">
                    <span className="comm-label">Protocol:</span>
                    <span className="comm-value">{gridStatus.communication.protocol}</span>
                  </div>
                  <div className="comm-item">
                    <span className="comm-label">Last Sync:</span>
                    <span className="comm-value">{gridStatus.communication.lastSync}</span>
                  </div>
                  <div className="comm-item">
                    <span className="comm-label">Latency:</span>
                    <span className="comm-value">{gridStatus.communication.latency}</span>
                  </div>
                  <div className="comm-item">
                    <span className="comm-label">Data Exchange:</span>
                    <span className="comm-value">Bi-directional</span>
                  </div>
                </div>

                <div className="grid-directive" style={{ borderColor: getDirectiveColor(gridStatus.energyFlow.gridDirective.action) }}>
                  <div className="directive-header">
                    <span className="directive-icon">
                      {gridStatus.energyFlow.gridDirective.action === 'maximize_charging' ? '⬆️' : 
                       gridStatus.energyFlow.gridDirective.action === 'reduce_load' ? '⬇️' : '⚖️'}
                    </span>
                    <strong>Grid Operator Directive</strong>
                  </div>
                  <p className="directive-message">{gridStatus.energyFlow.gridDirective.message}</p>
                  <p className="directive-priority">
                    Priority: <strong>{gridStatus.energyFlow.gridDirective.priority.toUpperCase()}</strong>
                  </p>
                </div>
              </>
            )}

            {!showAllCards && isSolarSource && (
              <div className="solar-info">
                <div className="solar-stats">
                  <div className="solar-stat-item">
                    <span className="stat-icon">⚡</span>
                    <div className="stat-info">
                      <span className="stat-label">Power Output</span>
                      <span className="stat-value">{inforData.P || 0} W</span>
                    </div>
                  </div>
                  <div className="solar-stat-item">
                    <span className="stat-icon">🔋</span>
                    <div className="stat-info">
                      <span className="stat-label">Voltage</span>
                      <span className="stat-value">{inforData.V || 0} V</span>
                    </div>
                  </div>
                  <div className="solar-stat-item">
                    <span className="stat-icon">⚙️</span>
                    <div className="stat-info">
                      <span className="stat-label">Current</span>
                      <span className="stat-value">{inforData.I || 0} A</span>
                    </div>
                  </div>
                </div>
                <div className="solar-message">
                  <p>🌱 Using clean, renewable solar energy</p>
                  <p className="solar-note">Grid integration will activate when charging begins</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Only show remaining cards when charging is active or Grid source is active */}
        {showAllCards && (
          <>
            {/* Energy Flow Visualization */}
            <div className="grid-card energy-flow-card">
          <div className="card-header">
            <span className="card-icon">⚡</span>
            <h3>Energy Flow Distribution</h3>
          </div>
          <div className="card-content">
            <div className="flow-diagram">
              <div className="flow-source solar-source">
                <div className="source-icon">☀️</div>
                <div className="source-info">
                  <h4>Solar</h4>
                  <p className="source-value">{gridStatus.energyFlow.sources.solar.used} kW</p>
                  <p className="source-percent">{gridStatus.energyFlow.sources.solar.percentage}%</p>
                </div>
              </div>

              <div className="flow-arrow">→</div>

              <div className="flow-center">
                <div className="demand-circle">
                  <div className="demand-value">{gridStatus.energyFlow.totalDemand}</div>
                  <div className="demand-label">kW Total</div>
                </div>
                <div className="renewable-badge">
                  <span>🌱 {gridStatus.energyFlow.renewablePercentage}% Renewable</span>
                </div>
              </div>

              <div className="flow-arrow">←</div>

              <div className="flow-source battery-source">
                <div className="source-icon">🔋</div>
                <div className="source-info">
                  <h4>Battery</h4>
                  <p className="source-value">{gridStatus.energyFlow.sources.battery.used} kW</p>
                  <p className="source-percent">{gridStatus.energyFlow.sources.battery.percentage}%</p>
                </div>
              </div>

              <div className="flow-arrow">→</div>

              <div className="flow-source grid-source">
                <div className="source-icon">🔌</div>
                <div className="source-info">
                  <h4>Grid</h4>
                  <p className="source-value">{gridStatus.energyFlow.sources.grid.used} kW</p>
                  <p className="source-percent">{gridStatus.energyFlow.sources.grid.percentage}%</p>
                </div>
              </div>
            </div>

            <div className="efficiency-meter">
              <div className="efficiency-label">System Efficiency</div>
              <div className="efficiency-bar">
                <div 
                  className="efficiency-fill"
                  style={{ width: `${gridStatus.energyFlow.efficiency}%` }}
                ></div>
              </div>
              <div className="efficiency-value">{gridStatus.energyFlow.efficiency}%</div>
            </div>
          </div>
        </div>

        {/* Battery Storage System */}
        <div className="grid-card battery-card">
          <div className="card-header">
            <span className="card-icon">🔋</span>
            <h3>Energy Storage System</h3>
          </div>
          <div className="card-content">
            <div className="battery-visual">
              <div className="battery-container">
                <div 
                  className="battery-level"
                  style={{ 
                    height: `${gridStatus.batteryStatus.chargePercentage}%`,
                    backgroundColor: getHealthColor(gridStatus.batteryStatus.status)
                  }}
                ></div>
                <div className="battery-percentage">{gridStatus.batteryStatus.chargePercentage}%</div>
              </div>
              <div className="battery-info">
                <p className="battery-status" style={{ color: getHealthColor(gridStatus.batteryStatus.status) }}>
                  {gridStatus.batteryStatus.status}
                </p>
                <p className="battery-charge">{gridStatus.batteryStatus.currentCharge} kWh</p>
              </div>
            </div>

            <div className="battery-details">
              <div className="battery-metric">
                <span className="metric-icon">📦</span>
                <div className="metric-info">
                  <span className="metric-label">Capacity</span>
                  <span className="metric-value">{gridStatus.batteryStatus.capacity} kWh</span>
                </div>
              </div>
              
              <div className="battery-metric">
                <span className="metric-icon">⚡</span>
                <div className="metric-info">
                  <span className="metric-label">Available Energy</span>
                  <span className="metric-value">{gridStatus.batteryStatus.availableEnergy} kWh</span>
                </div>
              </div>
              
              <div className="battery-metric">
                <span className="metric-icon">⏱️</span>
                <div className="metric-info">
                  <span className="metric-label">Est. Runtime</span>
                  <span className="metric-value">{gridStatus.batteryStatus.estimatedRuntime} hrs</span>
                </div>
              </div>
              
              <div className="battery-metric">
                <span className="metric-icon">⬆️</span>
                <div className="metric-info">
                  <span className="metric-label">Charge Rate</span>
                  <span className="metric-value">{gridStatus.batteryStatus.chargingRate} kW</span>
                </div>
              </div>
            </div>

            {parseFloat(gridStatus.energyFlow.sources.battery.charging) > 0 && (
              <div className="battery-action charging">
                <span className="action-icon">⚡</span>
                <span>Charging: {gridStatus.energyFlow.sources.battery.charging} kW from solar surplus</span>
              </div>
            )}
            
            {parseFloat(gridStatus.energyFlow.sources.battery.used) > 0 && (
              <div className="battery-action discharging">
                <span className="action-icon">⚡</span>
                <span>Discharging: {gridStatus.energyFlow.sources.battery.used} kW for peak support</span>
              </div>
            )}
          </div>
        </div>

        {/* Grid Health Metrics */}
        <div className="grid-card health-card">
          <div className="card-header">
            <span className="card-icon">💓</span>
            <h3>Grid Health Metrics</h3>
          </div>
          <div className="card-content">
            <div className="health-metrics">
              <div className="health-item">
                <div className="health-icon" style={{ color: getHealthColor(gridStatus.gridHealth.status) }}>
                  {gridStatus.gridHealth.status === 'Healthy' ? '✓' : 
                   gridStatus.gridHealth.status === 'Stressed' ? '⚠' : '✗'}
                </div>
                <div className="health-info">
                  <span className="health-label">Overall Status</span>
                  <span 
                    className="health-value"
                    style={{ color: getHealthColor(gridStatus.gridHealth.status) }}
                  >
                    {gridStatus.gridHealth.status}
                  </span>
                </div>
              </div>

              <div className="health-item">
                <div className="health-progress">
                  <div className="progress-label">
                    <span>Capacity</span>
                    <span>{gridStatus.gridHealth.capacity}%</span>
                  </div>
                  <div className="progress-bar">
                    <div 
                      className="progress-fill"
                      style={{ 
                        width: `${gridStatus.gridHealth.capacity}%`,
                        backgroundColor: gridStatus.gridHealth.capacity > 80 ? '#10b981' : 
                                       gridStatus.gridHealth.capacity > 60 ? '#f59e0b' : '#ef4444'
                      }}
                    ></div>
                  </div>
                </div>
              </div>

              <div className="health-item">
                <div className="health-progress">
                  <div className="progress-label">
                    <span>Stability</span>
                    <span>{gridStatus.gridHealth.stability}%</span>
                  </div>
                  <div className="progress-bar">
                    <div 
                      className="progress-fill"
                      style={{ 
                        width: `${gridStatus.gridHealth.stability}%`,
                        backgroundColor: '#10b981'
                      }}
                    ></div>
                  </div>
                </div>
              </div>

              <div className="health-specs">
                <div className="spec-item">
                  <span className="spec-label">Frequency:</span>
                  <span className="spec-value">{gridStatus.gridHealth.frequency} Hz</span>
                </div>
                <div className="spec-item">
                  <span className="spec-label">Voltage:</span>
                  <span className="spec-value">{gridStatus.gridHealth.voltage} V</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Integration Benefits */}
        <div className="grid-card benefits-card">
          <div className="card-header">
            <span className="card-icon">🌟</span>
            <h3>Smart Grid Benefits</h3>
          </div>
          <div className="card-content">
            <div className="benefits-list">
              <div className="benefit-item">
                <span className="benefit-icon">🔄</span>
                <div className="benefit-text">
                  <h4>Bi-Directional Communication</h4>
                  <p>Real-time data exchange with grid operators for optimal energy management</p>
                </div>
              </div>

              <div className="benefit-item">
                <span className="benefit-icon">🔋</span>
                <div className="benefit-text">
                  <h4>Peak Shaving</h4>
                  <p>Battery storage reduces peak demand, lowering grid stress and costs</p>
                </div>
              </div>

              <div className="benefit-item">
                <span className="benefit-icon">⚡</span>
                <div className="benefit-text">
                  <h4>Load Balancing</h4>
                  <p>Automatic distribution optimization across multiple energy sources</p>
                </div>
              </div>

              <div className="benefit-item">
                <span className="benefit-icon">💰</span>
                <div className="benefit-text">
                  <h4>Cost Optimization</h4>
                  <p>Charge battery during off-peak, use during peak for maximum savings</p>
                </div>
              </div>

              <div className="benefit-item">
                <span className="benefit-icon">🌱</span>
                <div className="benefit-text">
                  <h4>Renewable Integration</h4>
                  <p>Store excess solar energy for use when generation is unavailable</p>
                </div>
              </div>

              <div className="benefit-item">
                <span className="benefit-icon">🛡️</span>
                <div className="benefit-text">
                  <h4>Grid Resilience</h4>
                  <p>Battery backup ensures continuous operation during grid instability</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Operation Modes */}
        <div className="grid-card modes-card">
          <div className="card-header">
            <span className="card-icon">⚙️</span>
            <h3>Active Operation Modes</h3>
          </div>
          <div className="card-content">
            <div className="modes-list">
              <div className={`mode-item ${parseFloat(gridStatus.energyFlow.sources.solar.used) > 0 ? 'active' : ''}`}>
                <div className="mode-indicator"></div>
                <div className="mode-info">
                  <h4>Solar Direct Use</h4>
                  <p>Using {gridStatus.energyFlow.sources.solar.used} kW directly from solar panels</p>
                </div>
              </div>

              <div className={`mode-item ${parseFloat(gridStatus.energyFlow.sources.battery.charging) > 0 ? 'active' : ''}`}>
                <div className="mode-indicator"></div>
                <div className="mode-info">
                  <h4>Battery Charging</h4>
                  <p>Storing {gridStatus.energyFlow.sources.battery.charging} kW excess solar energy</p>
                </div>
              </div>

              <div className={`mode-item ${parseFloat(gridStatus.energyFlow.sources.battery.used) > 0 ? 'active' : ''}`}>
                <div className="mode-indicator"></div>
                <div className="mode-info">
                  <h4>Battery Discharging</h4>
                  <p>Providing {gridStatus.energyFlow.sources.battery.used} kW to reduce grid dependency</p>
                </div>
              </div>

              <div className={`mode-item ${parseFloat(gridStatus.energyFlow.sources.grid.used) > 0 ? 'active' : ''}`}>
                <div className="mode-indicator"></div>
                <div className="mode-info">
                  <h4>Grid Supplement</h4>
                  <p>Drawing {gridStatus.energyFlow.sources.grid.used} kW from main grid</p>
                </div>
              </div>
            </div>
          </div>
        </div>
          </>
        )}
      </div>

      <div className="grid-footer">
        <p>
          {showAllCards ? `Grid Integration Active • ${gridStatus.timestamp} • IEC 61850 Protocol` : 
           `Solar Mode Active • ${gridStatus.timestamp} • Renewable Energy`}
        </p>
      </div>
    </div>
  );
};

export default SmartGridPanel;
