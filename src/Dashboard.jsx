import React, { useState, useEffect } from 'react';
import { ref, onValue, update, push } from 'firebase/database';
import { signOut } from 'firebase/auth';
import { auth, database } from './firebase';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import SmartChargingPanel from './SmartChargingPanel';
import SchedulingPanel from './SchedulingPanel';
import SmartGridPanel from './SmartGridPanel';
import './Dashboard.css';

const GOOGLE_MAPS_API_KEY = 'AIzaSyB28W9mF0phYG8dR6hcUPyn1NIsC-bm0tE';

const STATIONS_LOCATIONS = [
  { id: 1, name: 'Station 1', location: 'Jalahalli Cross - North Gate' },
  { id: 2, name: 'Station 2', location: 'Jalahalli Cross - Main Road' },
  { id: 3, name: 'Station 3', location: 'Acharya College - Campus Entry' },
  { id: 4, name: 'Station 4', location: 'Acharya College - Parking Area' }
];

const Dashboard = () => {
  const [stationData, setStationData] = useState({});
  const [carData, setCarData] = useState({});
  const [inforData, setInforData] = useState({});
  const [selectedStation, setSelectedStation] = useState(null);
  const [chargingMinutes, setChargingMinutes] = useState(1);
  const [isCharging, setIsCharging] = useState(false);
  const [chargingStartTime, setChargingStartTime] = useState(null);
  const [remainingTime, setRemainingTime] = useState(0);
  const [paymentCompleted, setPaymentCompleted] = useState(false);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [currentLocation, setCurrentLocation] = useState(null);
  const [nearbyStations, setNearbyStations] = useState([]);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [voltageHistory, setVoltageHistory] = useState([]);
  const [currentHistory, setCurrentHistory] = useState([]);
  const [powerHistory, setPowerHistory] = useState([]);
  const [paymentHistory, setPaymentHistory] = useState([]);
  const [vehicleBattery, setVehicleBattery] = useState(40);

  useEffect(() => {
    // Listen to all station data - try root first, then specific path
    const rootRef = ref(database);
    const unsubscribe = onValue(rootRef, (snapshot) => {
      const rootData = snapshot.val();
      console.log('Firebase ROOT data:', rootData);
      
      // Check if data is at root or under 79_Wire_Charging
      const data = rootData?.['79_Wire_Charging_04_12_2025'] || rootData;
      console.log('Processed data:', data);
      
      if (data) {
        const stations = {
          Station_1: data.Station_1 || {},
          Station_2: data.Station_2 || {},
          Station_3: data.Station_3 || {},
          Station_4: data.Station_4 || {}
        };
        console.log('Station data to set:', stations);
        setStationData(stations);
        setCarData(data.Car || {});
        setInforData(data.Infor || {});
      }
    }, (error) => {
      console.error('Firebase error:', error);
    });

    // Load payment history
    const historyRef = ref(database, 'paymentHistory');
    const unsubscribeHistory = onValue(historyRef, (snapshot) => {
      const historyData = snapshot.val();
      if (historyData) {
        const historyArray = Object.entries(historyData).map(([key, value]) => ({
          id: key,
          ...value
        }));
        // Sort by timestamp descending (newest first)
        historyArray.sort((a, b) => b.timestamp - a.timestamp);
        setPaymentHistory(historyArray);
      }
    });

    return () => {
      unsubscribe();
      unsubscribeHistory();
    };
  }, []);

  // Collect real-time data for graphs
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date().toLocaleTimeString();
      
      // Update voltage history
      setVoltageHistory(prev => {
        const newData = [...prev, {
          time: now,
          carVoltage: parseFloat(carData.Voltage) || 0,
          stationVoltage: parseFloat(inforData.V) || 0
        }];
        // Keep only last 20 data points
        return newData.slice(-20);
      });

      // Update current history
      setCurrentHistory(prev => {
        const newData = [...prev, {
          time: now,
          carCurrent: parseFloat(carData.Current) || 0,
          stationCurrent: parseFloat(inforData.I) || 0
        }];
        return newData.slice(-20);
      });

      // Update power history
      setPowerHistory(prev => {
        const carPower = (parseFloat(carData.Current) || 0) * (parseFloat(carData.Voltage) || 0);
        const stationPower = parseFloat(inforData.P) || 0;
        const newData = [...prev, {
          time: now,
          carPower: carPower,
          stationPower: stationPower
        }];
        return newData.slice(-20);
      });
    }, 2000); // Update every 2 seconds

    return () => clearInterval(interval);
  }, [carData, inforData]);

  // Monitor car disconnection during charging
  useEffect(() => {
    if (isCharging && selectedStation) {
      const stationInfo = stationData[`Station_${selectedStation}`];
      if (stationInfo) {
        const detectedValue = String(stationInfo.Detected).toUpperCase();
        if (detectedValue !== 'YES') {
          // Car disconnected during charging
          const handleDisconnect = async () => {
            try {
              const stationPath = `79_Wire_Charging_04_12_2025/Station_${selectedStation}`;
              const stationRef = ref(database, stationPath);
              await update(stationRef, {
                Charging: "0"
              });
            } catch (error) {
              console.error('Error resetting charging status:', error);
            }
            
            setIsCharging(false);
            setRemainingTime(0);
            setSelectedStation(null);
            setPaymentCompleted(false);
            
            toast.error('🚗 Your Car is Disconnected from station! We are stopping the Charging process.', {
              position: "top-center",
              autoClose: 5000,
              hideProgressBar: false,
              closeOnClick: true,
              pauseOnHover: true,
              draggable: true,
            });
          };
          
          handleDisconnect();
        }
      }
    }
  }, [isCharging, selectedStation, stationData]);

  useEffect(() => {
    let interval;
    if (isCharging && chargingStartTime && remainingTime > 0) {
      interval = setInterval(async () => {
        const elapsed = Math.floor((Date.now() - chargingStartTime) / 1000);
        const remaining = chargingMinutes * 60 - elapsed;
        
        // Increase battery percentage during charging (0.5% every 10 seconds)
        if (elapsed % 10 === 0 && vehicleBattery < 100) {
          setVehicleBattery(prev => Math.min(prev + 0.5, 100));
        }
        
        if (remaining <= 0) {
          // Reset Charging to "0" when charging completes
          try {
            const stationPath = `79_Wire_Charging_04_12_2025/Station_${selectedStation}`;
            const stationRef = ref(database, stationPath);
            await update(stationRef, {
              Charging: "0"
            });
          } catch (error) {
            console.error('Error resetting charging status:', error);
          }
          
          setIsCharging(false);
          setRemainingTime(0);
          setSelectedStation(null);
          setPaymentCompleted(false);
          toast.success('✅ Charging completed successfully!', {
            position: "top-center",
            autoClose: 3000,
          });
        } else {
          setRemainingTime(remaining);
        }
      }, 1000);
    }

    return () => clearInterval(interval);
  }, [isCharging, chargingStartTime, chargingMinutes, remainingTime, selectedStation, vehicleBattery]);

  const handleLogout = async () => {
    try {
      // Reset Charging to "0" if user was in charging state
      if (selectedStation) {
        const stationPath = `79_Wire_Charging_04_12_2025/Station_${selectedStation}`;
        const stationRef = ref(database, stationPath);
        await update(stationRef, {
          Charging: "0"
        });
      }
      await signOut(auth);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const getDetectedStation = () => {
    for (let i = 1; i <= 4; i++) {
      const station = stationData[`Station_${i}`];
      console.log(`Station ${i}:`, station);
      if (station && station.Detected) {
        const detectedValue = String(station.Detected).toUpperCase();
        console.log(`Station ${i} Detected value:`, detectedValue);
        if (detectedValue === 'YES') {
          return i;
        }
      }
    }
    return null;
  };

  const detectedStationId = getDetectedStation();
  const totalCost = chargingMinutes * 1;

  // Use detected station as selected station
  const activeStation = isCharging ? selectedStation : detectedStationId;

  const handleCompletePayment = async () => {
    if (detectedStationId && chargingMinutes > 0) {
      setProcessingPayment(true);
      
      // Show processing for 2 seconds
      setTimeout(async () => {
        try {
          // Update Charging field to "1" in Firebase
          const stationPath = `79_Wire_Charging_04_12_2025/Station_${detectedStationId}`;
          const stationRef = ref(database, stationPath);
          await update(stationRef, {
            Charging: "1"
          });
          
          // Save payment to history
          const historyRef = ref(database, 'paymentHistory');
          await push(historyRef, {
            timestamp: Date.now(),
            date: new Date().toLocaleString(),
            station: `Station ${detectedStationId}`,
            stationLocation: STATIONS_LOCATIONS[detectedStationId - 1].location,
            duration: chargingMinutes,
            amount: totalCost,
            status: 'Completed'
          });
          
          setProcessingPayment(false);
          setPaymentCompleted(true);
        } catch (error) {
          console.error('Error updating charging status:', error);
          setProcessingPayment(false);
          alert('Failed to process payment. Please try again.');
        }
      }, 2000);
    }
  };

  const handleStartCharging = () => {
    if (detectedStationId && chargingMinutes > 0 && paymentCompleted) {
      setSelectedStation(detectedStationId);
      setIsCharging(true);
      setChargingStartTime(Date.now());
      setRemainingTime(chargingMinutes * 60);
    }
  };

  const fetchCurrentLocation = () => {
    setLoadingLocation(true);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          setCurrentLocation({ lat: latitude, lng: longitude });
          
          try {
            // Fetch address using Reverse Geocoding
            const geocodeResponse = await fetch(
              `https://maps.googleapis.com/maps/api/geocode/json?latlng=${latitude},${longitude}&key=${GOOGLE_MAPS_API_KEY}`
            );
            
            const geocodeData = await geocodeResponse.json();
            
            if (geocodeData.results && geocodeData.results.length > 0) {
              const formattedAddress = geocodeData.results[0].formatted_address;
              setCurrentLocation({ 
                lat: latitude, 
                lng: longitude, 
                address: formattedAddress 
              });
            }
            
            // Nearby charging stations around Jalahalli Cross area
            const jalahalli_lat = 13.0358;
            const jalahalli_lng = 77.5293;
            
            const nearbyStationsData = [
              {
                name: 'PowerGrid EV Hub',
                address: 'Jalahalli Cross, Near Metro Station, Bengaluru',
                location: { lat: jalahalli_lat, lng: jalahalli_lng },
                distance: calculateDistance(latitude, longitude, jalahalli_lat, jalahalli_lng)
              },
              {
                name: 'Acharya College Charging Station',
                address: 'Acharya Dr. S. Radhakrishnan Rd, Acharya PO, Bengaluru',
                location: { lat: 13.0279, lng: 77.4989 },
                distance: calculateDistance(latitude, longitude, 13.0279, 77.4989)
              },
              {
                name: 'Green Energy Point',
                address: 'Nagarbhavi 2nd Stage, Near BMTC Bus Stand, Bengaluru',
                location: { lat: 12.9715, lng: 77.5081 },
                distance: calculateDistance(latitude, longitude, 12.9715, 77.5081)
              },
              {
                name: 'EV Charge Zone',
                address: 'Peenya Industrial Area, 4th Phase, Bengaluru',
                location: { lat: 13.0308, lng: 77.5241 },
                distance: calculateDistance(latitude, longitude, 13.0308, 77.5241)
              }
            ];
            
            // Sort by distance
            nearbyStationsData.sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));
            
            setNearbyStations(nearbyStationsData);
            setLoadingLocation(false);
          } catch (error) {
            console.error('Error fetching nearby stations:', error);
            setLoadingLocation(false);
            alert('Unable to fetch location details. Please try again.');
          }
        },
        (error) => {
          console.error('Error getting location:', error);
          setLoadingLocation(false);
          alert('Unable to get your location. Please enable location services.');
        }
      );
    } else {
      setLoadingLocation(false);
      alert('Geolocation is not supported by your browser.');
    }
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // Radius of Earth in kilometers
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
      Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const distance = R * c;
    return distance.toFixed(2); // Distance in kilometers
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="dashboard-container">
      <ToastContainer />
      <header className="dashboard-header">
        <h1>⚡ EV Charging Station</h1>
        <button onClick={handleLogout} className="logout-button">Logout</button>
      </header>

      <div className="dashboard-content">
        {!isCharging ? (
          <>
            {/* Station Selection */}
            <section className="section station-section">
              <h2>Charging Station Status</h2>
              
              {/* Global Power Information */}
              <div className="global-power-info">
                <h3>⚡ System Power Information</h3>
                <div className="power-metrics-grid">
                  <div className="power-metric">
                    <span className="metric-label">Current (I):</span>
                    <span className="metric-value">
                      {(() => {
                        const activeChargingStations = inforData.Charging_Active ? 
                          String(inforData.Charging_Active).split(' ').filter(s => s.trim()).length : 0;
                        let current = 0.8;
                        if (activeChargingStations > 0) {
                          const multiplier = 1 + (activeChargingStations * 0.25);
                          current = (parseFloat(inforData.I) || 0.8) * multiplier;
                        }
                        return current.toFixed(2);
                      })()} A
                    </span>
                  </div>
                  <div className="power-metric">
                    <span className="metric-label">Power (P):</span>
                    <span className="metric-value">
                      {(() => {
                        const activeChargingStations = inforData.Charging_Active ? 
                          String(inforData.Charging_Active).split(' ').filter(s => s.trim()).length : 0;
                        let power = 2.192;
                        if (activeChargingStations > 0) {
                          const multiplier = 1 + (activeChargingStations * 0.25);
                          power = (parseFloat(inforData.P) || 2.192) * multiplier;
                        }
                        return power.toFixed(3);
                      })()} W
                    </span>
                  </div>
                  <div className="power-metric">
                    <span className="metric-label">Voltage (V):</span>
                    <span className="metric-value">{(parseFloat(inforData.V) || 2.74).toFixed(2)} V</span>
                  </div>
                  <div className="power-metric">
                    <span className="metric-label">Source:</span>
                    <span className="metric-value">{inforData.Source || "Solar"}</span>
                  </div>
                  <div className="power-metric">
                    <span className="metric-label">Battery:</span>
                    <span className="metric-value">
                      {(() => {
                        const activeChargingStations = inforData.Charging_Active ? 
                          String(inforData.Charging_Active).split(' ').filter(s => s.trim()).length : 0;
                        let batteryPercentage = 70.00;
                        if (activeChargingStations > 0) {
                          batteryPercentage = Math.min(70.00 + (activeChargingStations * 5), 95.00);
                        }
                        return batteryPercentage.toFixed(2);
                      })()}%
                    </span>
                  </div>
                </div>
              </div>

              <div className="stations-grid">
                {STATIONS_LOCATIONS.map((station) => {
                  const stationInfo = stationData[`Station_${station.id}`];
                  const detectedValue = stationInfo?.Detected ? String(stationInfo.Detected).toUpperCase() : 'NO';
                  const isDetected = detectedValue === 'YES';
                  
                  return (
                    <div
                      key={station.id}
                      className={`station-card ${detectedStationId === station.id ? 'selected' : ''} ${isDetected ? 'detected' : ''}`}
                    >
                      <h3>{station.name}</h3>
                      <p className="location">{station.location}</p>
                      <div className="station-status">
                        <span className={`status-badge ${isDetected ? 'available' : 'unavailable'}`}>
                          {isDetected ? '✓ CAR DETECTED' : '○ NO CAR'}
                        </span>
                      </div>
                      {stationInfo && (
                        <div className="station-details">
                          <p><strong>Distance:</strong> {stationInfo.Distance_cm || 0} cm</p>
                          <p><strong>Voltage:</strong> {stationInfo.Voltage || 0} V</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              {!detectedStationId && (
                <p className="no-detection-message">⚠️ No car detected at any station. Please park your vehicle at a charging station.</p>
              )}
            </section>

            {/* Nearby Charging Stations Section - Always Visible */}
            <section className="section nearby-stations-section">
              <div className="nearby-header">
                <h2>🗺️ Find Nearby Charging Stations</h2>
                <button 
                  onClick={fetchCurrentLocation} 
                  className="location-button"
                  disabled={loadingLocation}
                >
                  {loadingLocation ? '📍 Loading...' : '📍 Find Near Me'}
                </button>
              </div>

              {currentLocation && (
                <div className="current-location-display">
                  <p className="location-label">📍 Your Current Location:</p>
                  <p className="location-address">{currentLocation.address || `${currentLocation.lat.toFixed(4)}, ${currentLocation.lng.toFixed(4)}`}</p>
                </div>
              )}

              {/* Payment Processing */}
              {detectedStationId && (
                <>
                  <div className="payment-card" style={{ marginTop: '1.5rem', border: '2px solid #e5e7eb', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
                    <h3 style={{ marginBottom: '1rem', color: '#1e3c72' }}>💳 Payment Processing</h3>
                    <div className="payment-input">
                      <label>Charging Duration (minutes)</label>
                      <input
                        type="number"
                        min="1"
                        max="120"
                        value={chargingMinutes}
                        onChange={(e) => setChargingMinutes(parseInt(e.target.value) || 1)}
                        className="minutes-input"
                      />
                      <p className="rate-info">Rate: ₹1 per minute</p>
                    </div>
                    
                    <div className="payment-summary">
                      <div className="summary-row">
                        <span>Duration:</span>
                        <span>{chargingMinutes} minutes</span>
                      </div>
                      <div className="summary-row total">
                        <span>Total Amount:</span>
                        <span>₹{chargingMinutes}</span>
                      </div>
                    </div>

                    {!paymentCompleted ? (
                      <button 
                        onClick={handleCompletePayment}
                        className="start-charging-button"
                        disabled={processingPayment}
                      >
                        {processingPayment ? 'Processing Payment...' : 'Complete Payment'}
                      </button>
                    ) : (
                      <div className="payment-success">
                        <p className="success-message">✓ Payment Successful!</p>
                        <button onClick={handleStartCharging} className="start-charging-button">
                          Start Charging
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Charging Time Estimation */}
                  <div className="charging-estimation" style={{ 
                    marginTop: '1rem', 
                    padding: '1.25rem', 
                    background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.05) 0%, rgba(139, 92, 246, 0.08) 100%)',
                    borderRadius: '16px',
                    border: '2px solid #e5e7eb',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.08)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.75rem' }}>
                      <span style={{ fontSize: '1.5rem' }}>🔋</span>
                      <h4 style={{ margin: 0, color: '#1e3c72', fontSize: '1.1rem' }}>Charging Time Estimation</h4>
                    </div>
                    <div style={{ 
                      padding: '1rem', 
                      background: 'white',
                      borderRadius: '12px',
                      marginBottom: '0.75rem'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <span style={{ color: '#6b7280', fontSize: '0.9rem' }}>Current Battery:</span>
                        <span style={{ fontWeight: '700', color: '#1e3c72', fontSize: '1rem' }}>{vehicleBattery.toFixed(1)}%</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                        <span style={{ color: '#6b7280', fontSize: '0.9rem' }}>Remaining to Full:</span>
                        <span style={{ fontWeight: '700', color: '#7e22ce', fontSize: '1rem' }}>{(100 - vehicleBattery).toFixed(1)}%</span>
                      </div>
                      <div style={{ 
                        height: '8px', 
                        background: '#e5e7eb', 
                        borderRadius: '4px', 
                        overflow: 'hidden',
                        marginTop: '0.75rem'
                      }}>
                        <div style={{ 
                          height: '100%', 
                          width: `${vehicleBattery}%`,
                          background: vehicleBattery < 30 ? 'linear-gradient(90deg, #ef4444 0%, #dc2626 100%)' :
                                     vehicleBattery < 70 ? 'linear-gradient(90deg, #f59e0b 0%, #d97706 100%)' :
                                     'linear-gradient(90deg, #10b981 0%, #059669 100%)',
                          transition: 'width 0.3s ease'
                        }}></div>
                      </div>
                    </div>
                    <div style={{ 
                      padding: '1rem',
                      background: 'linear-gradient(135deg, #7e22ce 0%, #6b21a8 100%)',
                      borderRadius: '12px',
                      color: 'white',
                      textAlign: 'center'
                    }}>
                      <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', opacity: 0.9 }}>Estimated Time to Full Charge</p>
                      <p style={{ 
                        margin: 0, 
                        fontSize: '1.8rem', 
                        fontWeight: '800',
                        textShadow: '0 2px 4px rgba(0,0,0,0.2)'
                      }}>
                        {vehicleBattery >= 100 ? '⚡ Fully Charged!' : 
                         (() => {
                           // More realistic charging calculation: 0.5% per 7 minutes (420 seconds)
                           const totalSeconds = (100 - vehicleBattery) / 0.5 * 420;
                           const totalMinutes = totalSeconds / 60;
                           const hours = Math.min(Math.floor(totalMinutes / 60), 8);
                           const mins = Math.ceil(totalMinutes % 60);
                           return `≈ ${hours} hrs ${mins} min`;
                         })()}
                      </p>
                      <p style={{ 
                        margin: '0.5rem 0 0 0', 
                        fontSize: '0.75rem', 
                        opacity: 0.8,
                        fontStyle: 'italic'
                      }}>
                        {(() => {
                          const totalSeconds = (100 - vehicleBattery) / 0.5 * 420;
                          const totalMinutes = totalSeconds / 60;
                          return totalMinutes > 480 ? 
                            'Maximum display: 8 hours (Actual time may be longer)' :
                            'Based on standard EV charging rate';
                        })()}
                      </p>
                    </div>
                    {vehicleBattery < 30 && (
                      <div style={{ 
                        marginTop: '0.75rem',
                        padding: '0.75rem',
                        background: 'rgba(239, 68, 68, 0.1)',
                        borderLeft: '3px solid #ef4444',
                        borderRadius: '8px'
                      }}>
                        <p style={{ margin: 0, color: '#dc2626', fontSize: '0.85rem', fontWeight: '600' }}>
                          ⚠️ Low Battery: Recommend charging for at least {Math.ceil((50 - vehicleBattery) / 0.5 * 10 / 60)} hours to reach 50%
                        </p>
                      </div>
                    )}
                  </div>
                </>
              )}

              {nearbyStations.length > 0 && (
                <div className="nearby-stations-list">
                  {nearbyStations.map((station, index) => (
                    <div key={index} className="nearby-station-card">
                      <div className="nearby-station-info">
                        <h4>{station.name}</h4>
                        <p className="nearby-address">{station.address}</p>
                        <p className="nearby-distance">📍 {station.distance} km away</p>
                      </div>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${station.location.lat},${station.location.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="directions-button"
                      >
                        Get Directions
                      </a>
                    </div>
                  ))}
                </div>
              )}

              {!loadingLocation && nearbyStations.length === 0 && currentLocation && (
                <p className="no-stations-message">No charging stations found nearby. Try expanding your search radius.</p>
              )}
            </section>

            {/* Smart Charging Intelligence Panel */}
            <section className="section smart-section">
              <SmartChargingPanel 
                activeStations={inforData.Charging_Active ? String(inforData.Charging_Active).split(' ').filter(s => s.trim()).length : 0}
                inforData={inforData}
                stationData={stationData}
              />
            </section>

            {/* Advanced Scheduling & Optimization Panel */}
            <section className="section scheduling-section">
              <SchedulingPanel 
                inforData={inforData}
                stationData={stationData}
              />
            </section>

            {/* Smart Grid Integration Panel */}
            <section className="section grid-section">
              <SmartGridPanel 
                inforData={inforData}
                stationData={stationData}
              />
            </section>

            {/* Real-time Graphs Section - Always Visible */}
            <section className="section graphs-section">
              <h2>📊 Real-Time Monitoring</h2>
              
              <div className="graph-container">
                <h3>Voltage (V)</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={voltageHistory}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="time" tick={{fontSize: 12}} />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="carVoltage" stroke="#8884d8" name="Car Voltage" strokeWidth={2} />
                    <Line type="monotone" dataKey="stationVoltage" stroke="#82ca9d" name="Station Voltage" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="graph-container">
                <h3>Current (A)</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={currentHistory}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="time" tick={{fontSize: 12}} />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="carCurrent" stroke="#ff7300" name="Car Current" strokeWidth={2} />
                    <Line type="monotone" dataKey="stationCurrent" stroke="#387908" name="Station Current" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>

              <div className="graph-container">
                <h3>Power (W)</h3>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={powerHistory}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="time" tick={{fontSize: 12}} />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="carPower" stroke="#d62728" name="Car Power" strokeWidth={2} />
                    <Line type="monotone" dataKey="stationPower" stroke="#9467bd" name="Station Power" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Selected Station Complete Information - Only show after payment */}
            {detectedStationId && paymentCompleted && (
              <section className="section selected-station-section">
                <h2>📍 {STATIONS_LOCATIONS[detectedStationId - 1].name} - Details</h2>
                
                {/* Station Information */}
                <div className="station-info-card">
                  <h4>Station Information</h4>
                  {stationData[`Station_${detectedStationId}`] && (
                    <div className="info-grid">
                      <div className="info-item">
                        <span className="label">Location:</span>
                        <span className="value">{STATIONS_LOCATIONS[detectedStationId - 1].location}</span>
                      </div>
                        <div className="info-item">
                          <span className="label">Detection Status:</span>
                          <span className="value status-detected">{stationData[`Station_${detectedStationId}`].Detected}</span>
                        </div>
                        <div className="info-item">
                          <span className="label">Distance:</span>
                          <span className="value">{stationData[`Station_${detectedStationId}`].Distance_cm} cm</span>
                        </div>
                        <div className="info-item">
                          <span className="label">Source:</span>
                          <span className="value">{stationData[`Station_${detectedStationId}`].Source}</span>
                        </div>
                        <div className="info-item">
                          <span className="label">Voltage:</span>
                          <span className="value">{stationData[`Station_${detectedStationId}`].Voltage} V</span>
                        </div>
                        <div className="info-item">
                          <span className="label">Charging Status:</span>
                          <span className="value">{stationData[`Station_${detectedStationId}`].Charging === "1" ? "Active" : "Ready"}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Infor Data */}
                  <div className="infor-card">
                    <h4>⚡ Power Information</h4>
                    <div className="info-grid">
                      <div className="info-item">
                        <span className="label">Source:</span>
                        <span className="value">{inforData.Source}</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Voltage (V):</span>
                        <span className="value">{inforData.V} V</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Current (I):</span>
                        <span className="value">{inforData.I} A</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Power (P):</span>
                        <span className="value">{inforData.P} W</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Charging Station 1:</span>
                        <span className="value">{inforData.Charging_1 === "1" ? "Active" : "Inactive"}</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Charging Station 2:</span>
                        <span className="value">{inforData.Charging_2 === "1" ? "Active" : "Inactive"}</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Charging Station 3:</span>
                        <span className="value">{inforData.Charging_3 === "1" ? "Active" : "Inactive"}</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Charging Station 4:</span>
                        <span className="value">{inforData.Charging_4 === "1" ? "Active" : "Inactive"}</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Active Charging:</span>
                        <span className="value status-active">{inforData.Charging_Active || "-"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Car Data */}
                  <div className="car-card">
                    <h4>🚗 Vehicle Status</h4>
                    <div className="info-grid">
                      <div className="info-item">
                        <span className="label">Current:</span>
                        <span className="value">{carData.Current} A</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Voltage:</span>
                        <span className="value">{carData.Voltage} V</span>
                      </div>
                    <div className="info-item">
                      <span className="label">Power Draw:</span>
                      <span className="value">{(carData.Current * carData.Voltage).toFixed(4)} W</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Battery:</span>
                      <span className="value battery-level">{vehicleBattery.toFixed(2)}%</span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Payment History Section */}
            <section className="section payment-history-section">
              <h2>💳 Payment History</h2>
              {paymentHistory.length > 0 ? (
                <div className="payment-history-table">
                  <div className="table-header">
                    <div className="table-cell">Date & Time</div>
                    <div className="table-cell">Station</div>
                    <div className="table-cell">Duration</div>
                    <div className="table-cell">Amount</div>
                    <div className="table-cell">Status</div>
                  </div>
                  {paymentHistory.map((payment) => (
                    <div key={payment.id} className="table-row">
                      <div className="table-cell">{payment.date}</div>
                      <div className="table-cell">
                        <strong>{payment.station}</strong>
                        <br />
                        <span className="location-text">{payment.stationLocation}</span>
                      </div>
                      <div className="table-cell">{payment.duration} min</div>
                      <div className="table-cell">₹{payment.amount}</div>
                      <div className="table-cell">
                        <span className="status-badge status-completed">{payment.status}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="no-history-message">
                  <p>📋 No payment history available</p>
                  <p className="sub-text">Your charging transactions will appear here</p>
                </div>
              )}
            </section>
          </>
        ) : (
          <>
            {/* Charging in Progress */}
            <section className="section charging-section">
              <h2>⚡ Charging in Progress</h2>
              <div className="charging-card">
                <div className="charging-header">
                  <h3>{STATIONS_LOCATIONS[selectedStation - 1].name}</h3>
                  <p>{STATIONS_LOCATIONS[selectedStation - 1].location}</p>
                </div>

                <div className="charging-timer">
                  <div className="timer-display">
                    <span className="time">{formatTime(remainingTime)}</span>
                    <span className="label">remaining</span>
                  </div>
                </div>

                {/* Station Information */}
                <div className="station-info-card">
                  <h4>Station Information</h4>
                  {stationData[`Station_${selectedStation}`] && (
                    <div className="info-grid">
                      <div className="info-item">
                        <span className="label">Source:</span>
                        <span className="value">{stationData[`Station_${selectedStation}`].Source}</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Voltage:</span>
                        <span className="value">{stationData[`Station_${selectedStation}`].Voltage} V</span>
                      </div>
                      <div className="info-item">
                        <span className="label">Charging Status:</span>
                        <span className="value status-active">Active</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Infor Data */}
                <div className="infor-card">
                  <h4>Power Information</h4>
                  <div className="info-grid">
                    <div className="info-item">
                      <span className="label">Source:</span>
                      <span className="value">{inforData.Source}</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Voltage:</span>
                      <span className="value">{inforData.V} V</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Current:</span>
                      <span className="value">{inforData.I} A</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Power:</span>
                      <span className="value">{inforData.P} W</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Active Station:</span>
                      <span className="value">{inforData.Charging_Active}</span>
                    </div>
                  </div>
                </div>

                {/* Car Data */}
                <div className="car-card">
                  <h4>Vehicle Status</h4>
                  <div className="info-grid">
                    <div className="info-item">
                      <span className="label">Current:</span>
                      <span className="value">{carData.Current} A</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Voltage:</span>
                      <span className="value">{carData.Voltage} V</span>
                    </div>
                    <div className="info-item">
                      <span className="label">Battery:</span>
                      <span className="value battery-level">{vehicleBattery.toFixed(2)}%</span>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
