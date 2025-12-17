/**
 * Advanced Scheduling and Optimization Engine
 * Implements ML-based predictive scheduling and real-time adaptive optimization
 */

// Machine Learning Demand Prediction Model
export class MLDemandPredictor {
  constructor() {
    // Historical patterns (simplified training data)
    this.hourlyPatterns = this.initializeHourlyPatterns();
    this.weatherImpact = {
      'Sunny': 1.0,
      'Little Cloudy': 0.95,
      'Cloudy': 0.9,
      'Rainy': 0.85,
      'Winter': 0.8
    };
  }

  initializeHourlyPatterns() {
    // Normalized demand patterns by hour (0-1 scale)
    return {
      0: 0.15, 1: 0.12, 2: 0.10, 3: 0.08, 4: 0.10, 5: 0.15,
      6: 0.35, 7: 0.65, 8: 0.90, 9: 0.95, 10: 0.85, 11: 0.75,
      12: 0.70, 13: 0.65, 14: 0.60, 15: 0.70, 16: 0.80, 17: 0.92,
      18: 0.98, 19: 0.95, 20: 0.85, 21: 0.65, 22: 0.45, 23: 0.25
    };
  }

  // Predict demand for a specific hour
  predictHourlyDemand(hour, weather, dayOfWeek) {
    const basePattern = this.hourlyPatterns[hour] || 0.5;
    const weatherMultiplier = this.weatherImpact[weather] || 0.9;
    const weekendFactor = (dayOfWeek === 0 || dayOfWeek === 6) ? 0.85 : 1.0;
    
    // Add some variance for realism
    const variance = (Math.random() * 0.1) - 0.05;
    
    const demand = basePattern * weatherMultiplier * weekendFactor + variance;
    return Math.max(0.05, Math.min(1.0, demand)); // Clamp between 0.05 and 1.0
  }

  // Predict demand for next 24 hours
  predict24HourDemand(currentWeather) {
    const predictions = [];
    const now = new Date();
    const currentHour = now.getHours();
    const dayOfWeek = now.getDay();

    for (let i = 0; i < 24; i++) {
      const hour = (currentHour + i) % 24;
      const futureDay = dayOfWeek + Math.floor((currentHour + i) / 24);
      
      // Adjust weather prediction (simple simulation)
      let weather = currentWeather;
      if (hour >= 18 || hour < 6) {
        weather = 'Winter'; // Night time
      } else if (hour >= 15) {
        weather = 'Little Cloudy';
      }

      const demand = this.predictHourlyDemand(hour, weather, futureDay % 7);
      
      predictions.push({
        hour: hour,
        timeLabel: `${hour.toString().padStart(2, '0')}:00`,
        demand: (demand * 100).toFixed(1),
        demandLevel: this.getDemandLevel(demand),
        weather: weather
      });
    }

    return predictions;
  }

  getDemandLevel(demand) {
    if (demand > 0.85) return 'Very High';
    if (demand > 0.65) return 'High';
    if (demand > 0.40) return 'Medium';
    if (demand > 0.20) return 'Low';
    return 'Very Low';
  }
}

// Renewable Energy Availability Predictor
export class RenewableEnergyPredictor {
  constructor() {
    this.solarPeakHours = [10, 11, 12, 13, 14];
  }

  predictSolarAvailability(hour, weather) {
    if (hour < 6 || hour >= 18) return 0; // No solar at night

    const weatherFactors = {
      'Sunny': 1.0,
      'Little Cloudy': 0.7,
      'Cloudy': 0.5,
      'Rainy': 0.2,
      'Winter': 0.0
    };

    const baseAvailability = weatherFactors[weather] || 0.5;
    
    // Time-based multiplier
    let timeMultiplier = 0.6;
    if (this.solarPeakHours.includes(hour)) {
      timeMultiplier = 1.2;
    } else if (hour >= 8 && hour <= 16) {
      timeMultiplier = 0.9;
    }

    return Math.min(100, baseAvailability * timeMultiplier * 100);
  }

  predict24HourSolar(currentWeather) {
    const predictions = [];
    const now = new Date();
    const currentHour = now.getHours();

    for (let i = 0; i < 24; i++) {
      const hour = (currentHour + i) % 24;
      
      let weather = currentWeather;
      if (hour >= 18 || hour < 6) {
        weather = 'Winter';
      } else if (hour >= 15) {
        weather = 'Little Cloudy';
      }

      const solar = this.predictSolarAvailability(hour, weather);
      
      predictions.push({
        hour: hour,
        timeLabel: `${hour.toString().padStart(2, '0')}:00`,
        availability: solar.toFixed(1),
        level: this.getSolarLevel(solar)
      });
    }

    return predictions;
  }

  getSolarLevel(solar) {
    if (solar > 80) return 'Excellent';
    if (solar > 60) return 'Good';
    if (solar > 30) return 'Fair';
    if (solar > 0) return 'Poor';
    return 'None';
  }
}

// Advanced Scheduling Optimizer
export class AdvancedScheduler {
  constructor() {
    this.demandPredictor = new MLDemandPredictor();
    this.solarPredictor = new RenewableEnergyPredictor();
  }

  // Calculate optimal charging windows for next 24 hours
  calculateOptimalWindows(currentWeather) {
    const demandForecast = this.demandPredictor.predict24HourDemand(currentWeather);
    const solarForecast = this.solarPredictor.predict24HourSolar(currentWeather);

    const windows = demandForecast.map((demand, index) => {
      const solar = solarForecast[index];
      
      // Calculate optimization score (0-100)
      // Lower demand + Higher solar = Better score
      const demandScore = 100 - parseFloat(demand.demand);
      const solarScore = parseFloat(solar.availability);
      const gridLoadScore = this.getGridLoadScore(demand.hour);
      
      const overallScore = (demandScore * 0.4) + (solarScore * 0.4) + (gridLoadScore * 0.2);

      return {
        hour: demand.hour,
        timeLabel: demand.timeLabel,
        demand: demand.demand,
        demandLevel: demand.demandLevel,
        solar: solar.availability,
        solarLevel: solar.level,
        gridLoad: this.getGridLoadLevel(demand.hour),
        score: overallScore.toFixed(1),
        recommendation: this.getRecommendation(overallScore),
        costEstimate: this.estimateCost(overallScore)
      };
    });

    return windows;
  }

  getGridLoadScore(hour) {
    // Peak hours have low score, off-peak have high score
    if ((hour >= 8 && hour <= 10) || (hour >= 18 && hour <= 21)) {
      return 20; // Peak hours
    } else if (hour >= 11 && hour <= 17) {
      return 50; // High load
    } else if ((hour >= 6 && hour < 8) || (hour >= 22 && hour <= 23)) {
      return 70; // Medium load
    } else {
      return 95; // Low load (optimal)
    }
  }

  getGridLoadLevel(hour) {
    if ((hour >= 8 && hour <= 10) || (hour >= 18 && hour <= 21)) {
      return 'Peak';
    } else if (hour >= 11 && hour <= 17) {
      return 'High';
    } else if ((hour >= 6 && hour < 8) || (hour >= 22 && hour <= 23)) {
      return 'Medium';
    } else {
      return 'Low';
    }
  }

  getRecommendation(score) {
    if (score >= 80) return 'Highly Recommended';
    if (score >= 65) return 'Recommended';
    if (score >= 50) return 'Acceptable';
    if (score >= 35) return 'Not Ideal';
    return 'Avoid';
  }

  estimateCost(score) {
    // Higher score = Lower cost
    const baseCost = 5.0; // Base cost per kWh
    const discount = (score / 100) * 2.5; // Up to 50% discount
    return (baseCost - discount).toFixed(2);
  }

  // Find best charging windows in next 24 hours
  findBestChargingWindows(count = 3) {
    const currentWeather = this.getCurrentWeather();
    const allWindows = this.calculateOptimalWindows(currentWeather);
    
    // Sort by score descending
    const sorted = [...allWindows].sort((a, b) => parseFloat(b.score) - parseFloat(a.score));
    
    return sorted.slice(0, count);
  }

  // Real-time adaptive scheduling
  getAdaptiveSchedule(currentDemand, currentSolar, detectedCars) {
    const now = new Date();
    const currentHour = now.getHours();
    const weather = this.getCurrentWeather();
    
    // Predict next 6 hours for immediate planning
    const shortTermForecast = this.calculateOptimalWindows(weather).slice(0, 6);
    
    // Current system status
    const currentScore = this.calculateCurrentScore(currentDemand, currentSolar);
    
    // Scheduling recommendation
    let schedulingAction = {
      action: 'continue',
      reason: 'Normal operation',
      nextOptimalWindow: null
    };

    if (detectedCars > 0) {
      if (currentScore < 40) {
        // Current conditions are poor
        const betterWindows = shortTermForecast.filter(w => parseFloat(w.score) > 60);
        if (betterWindows.length > 0) {
          schedulingAction = {
            action: 'defer',
            reason: 'Better charging window available soon',
            nextOptimalWindow: betterWindows[0],
            currentScore: currentScore.toFixed(1),
            potentialSavings: ((parseFloat(betterWindows[0].score) - currentScore) / 100 * 2.5).toFixed(2)
          };
        }
      } else if (currentScore >= 70) {
        schedulingAction = {
          action: 'charge_now',
          reason: 'Optimal conditions detected',
          currentScore: currentScore.toFixed(1),
          estimatedCost: this.estimateCost(currentScore)
        };
      }
    }

    return {
      currentConditions: {
        score: currentScore.toFixed(1),
        recommendation: this.getRecommendation(currentScore),
        demand: currentDemand,
        solar: currentSolar,
        weather: weather
      },
      shortTermForecast: shortTermForecast,
      schedulingAction: schedulingAction,
      timestamp: now.toLocaleTimeString()
    };
  }

  calculateCurrentScore(demand, solar) {
    const demandScore = 100 - demand;
    const solarScore = solar;
    const hour = new Date().getHours();
    const gridLoadScore = this.getGridLoadScore(hour);
    
    return (demandScore * 0.4) + (solarScore * 0.4) + (gridLoadScore * 0.2);
  }

  getCurrentWeather() {
    const hour = new Date().getHours();
    if (hour >= 6 && hour < 15) {
      return 'Sunny';
    } else if (hour >= 15 && hour < 18) {
      return 'Little Cloudy';
    } else {
      return 'Winter';
    }
  }
}

// Real-time Optimizer
export class RealTimeOptimizer {
  constructor() {
    this.updateInterval = 5000; // 5 seconds
    this.optimizer = new AdvancedScheduler();
  }

  // Continuous optimization based on real-time data
  optimizeInRealTime(stationData, solarData, gridData) {
    const recommendations = [];

    // Analyze each station
    Object.keys(stationData).forEach(stationKey => {
      const station = stationData[stationKey];
      if (station.Detected === 'YES' && station.Charging === '0') {
        // Car detected but not charging - should we start?
        const schedule = this.optimizer.getAdaptiveSchedule(
          parseFloat(gridData.demand || 50),
          parseFloat(solarData.availability || 50),
          1
        );

        if (schedule.schedulingAction.action === 'charge_now') {
          recommendations.push({
            station: stationKey,
            action: 'START_CHARGING',
            reason: schedule.schedulingAction.reason,
            score: schedule.currentConditions.score
          });
        } else if (schedule.schedulingAction.action === 'defer') {
          recommendations.push({
            station: stationKey,
            action: 'DEFER',
            reason: schedule.schedulingAction.reason,
            nextWindow: schedule.schedulingAction.nextOptimalWindow,
            savings: schedule.schedulingAction.potentialSavings
          });
        }
      }
    });

    return recommendations;
  }

  // Calculate load balancing priorities
  calculateLoadPriorities(activeStations, totalCapacity) {
    const priorities = [];
    
    activeStations.forEach(station => {
      const urgencyScore = station.urgency === 'high' ? 3 : station.urgency === 'normal' ? 2 : 1;
      const waitTimeScore = (station.waitTime || 0) / 60; // Convert minutes to score
      const solarScore = station.solarAvailable ? 1.5 : 1.0;
      
      const totalScore = urgencyScore + waitTimeScore + solarScore;
      
      priorities.push({
        station: station.id,
        priorityScore: totalScore,
        allocatedPower: 0
      });
    });

    // Sort by priority score
    priorities.sort((a, b) => b.priorityScore - a.priorityScore);

    // Allocate power proportionally
    const totalPriorityScore = priorities.reduce((sum, p) => sum + p.priorityScore, 0);
    priorities.forEach(p => {
      p.allocatedPower = ((p.priorityScore / totalPriorityScore) * totalCapacity).toFixed(2);
    });

    return priorities;
  }
}

export default {
  MLDemandPredictor,
  RenewableEnergyPredictor,
  AdvancedScheduler,
  RealTimeOptimizer
};
