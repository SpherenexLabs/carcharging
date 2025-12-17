/**
 * Smart Charging Engine
 * Implements PSO-based optimization and ML-driven decision making
 */

// Particle Swarm Optimization for Dynamic Station Placement
export class PSOOptimizer {
  constructor(stations, demandData) {
    this.stations = stations;
    this.demandData = demandData;
    this.particles = [];
    this.globalBest = null;
    this.w = 0.7; // Inertia weight
    this.c1 = 1.5; // Cognitive parameter
    this.c2 = 1.5; // Social parameter
  }

  // Calculate fitness based on demand coverage and accessibility
  calculateFitness(position) {
    let coverage = 0;
    let accessibility = 0;
    
    // Calculate demand coverage score
    this.demandData.forEach(demand => {
      const distance = this.calculateDistance(position, demand.location);
      if (distance < 5) { // Within 5km radius
        coverage += demand.intensity * (1 - distance / 5);
      }
    });

    // Calculate accessibility (proximity to roads, populated areas)
    accessibility = 100 - (position.traffic_congestion * 0.3) - (position.infrastructure_cost * 0.2);

    return coverage * 0.7 + accessibility * 0.3;
  }

  calculateDistance(pos1, pos2) {
    const R = 6371; // Earth's radius in km
    const dLat = (pos2.lat - pos1.lat) * Math.PI / 180;
    const dLon = (pos2.lng - pos1.lng) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(pos1.lat * Math.PI / 180) * Math.cos(pos2.lat * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  // Get optimization score for current placement
  getOptimizationScore(stations) {
    let totalScore = 0;
    stations.forEach(station => {
      const fitness = this.calculateFitness(station.position);
      totalScore += fitness;
    });
    return (totalScore / stations.length).toFixed(2);
  }
}

// Smart Charging Decision Engine
export class SmartChargingDecisionEngine {
  constructor() {
    this.weatherConditions = ['Sunny', 'Cloudy', 'Rainy', 'Night'];
    this.gridLoadLevels = ['Low', 'Medium', 'High', 'Peak'];
  }

  // Get current weather condition based on system time
  getCurrentWeather() {
    const hour = new Date().getHours();
    
    // Morning (6 AM - 3:30 PM): Sunny
    if (hour >= 6 && hour < 15) {
      return 'Sunny';
    }
    // Afternoon (3:30 PM - 6 PM): Little Cloudy
    else if (hour >= 15 && hour < 18) {
      return 'Little Cloudy';
    }
    // Night (6 PM - 6 AM): Winter
    else {
      return 'Winter';
    }
  }

  // Get solar availability based on weather and time
  getSolarAvailability(weather) {
    const hour = new Date().getHours();
    
    if (hour < 6 || hour >= 18) return 0; // Night time - no solar
    
    const weatherMultiplier = {
      'Sunny': 1.0,
      'Little Cloudy': 0.7,
      'Cloudy': 0.6,
      'Rainy': 0.3,
      'Winter': 0,
      'Night': 0
    };

    // Peak solar hours 10am - 2pm
    let timeMultiplier = 1.0;
    if (hour >= 10 && hour <= 14) {
      timeMultiplier = 1.2;
    } else if (hour < 9 || hour > 16) {
      timeMultiplier = 0.7;
    }

    return ((weatherMultiplier[weather] || 0.5) * timeMultiplier * 100).toFixed(1);
  }

  // Get grid load based on time of day
  getGridLoad() {
    const hour = new Date().getHours();
    
    // Peak hours: 8-10am, 6-9pm
    if ((hour >= 8 && hour <= 10) || (hour >= 18 && hour <= 21)) {
      return 'Peak';
    }
    // High load: 11am-5pm
    else if (hour >= 11 && hour <= 17) {
      return 'High';
    }
    // Medium load: 6-8am, 10-11pm
    else if ((hour >= 6 && hour < 8) || (hour >= 22 && hour <= 23)) {
      return 'Medium';
    }
    // Low load: 12am-6am
    else {
      return 'Low';
    }
  }

  // Calculate optimal charging rate based on multiple factors
  calculateOptimalChargingRate(baseRate, urgency, activeStations) {
    const weather = this.getCurrentWeather();
    const solarAvailability = parseFloat(this.getSolarAvailability(weather));
    const gridLoad = this.getGridLoad();

    let rateMultiplier = 1.0;

    // Solar availability factor
    if (solarAvailability > 70) {
      rateMultiplier += 0.3; // Boost when solar is abundant
    } else if (solarAvailability < 30) {
      rateMultiplier -= 0.2; // Reduce when solar is low
    }

    // Grid load factor
    const gridMultipliers = {
      'Low': 0.2,
      'Medium': 0.0,
      'High': -0.15,
      'Peak': -0.3
    };
    rateMultiplier += gridMultipliers[gridLoad];

    // User urgency factor
    if (urgency === 'high') {
      rateMultiplier += 0.25;
    } else if (urgency === 'low') {
      rateMultiplier -= 0.15;
    }

    // Active stations load balancing
    if (activeStations > 2) {
      rateMultiplier -= 0.1 * (activeStations - 2);
    }

    // Ensure rate stays within reasonable bounds (0.5x to 1.5x)
    rateMultiplier = Math.max(0.5, Math.min(1.5, rateMultiplier));

    return {
      optimalRate: (baseRate * rateMultiplier).toFixed(2),
      multiplier: rateMultiplier.toFixed(2),
      factors: {
        weather,
        solarAvailability: `${solarAvailability}%`,
        gridLoad,
        urgency,
        activeStations
      }
    };
  }

  // Get charging recommendation
  getChargingRecommendation(gridLoad, solarAvailability, detectedCars = 0, activeStations = 0) {
    // No cars detected
    if (detectedCars === 0) {
      return {
        status: 'info',
        message: 'No vehicles detected at charging stations. System ready and awaiting connections.',
        icon: 'ℹ️'
      };
    }
    
    // Cars detected but not charging
    if (detectedCars > 0 && activeStations === 0) {
      return {
        status: 'info',
        message: `${detectedCars} vehicle${detectedCars > 1 ? 's' : ''} detected. Ready to begin charging session.`,
        icon: '🚗'
      };
    }
    
    // Active charging scenarios
    if (gridLoad === 'Peak' && activeStations > 0) {
      return {
        status: 'warning',
        message: `Charging ${activeStations} vehicle${activeStations > 1 ? 's' : ''} - Peak grid hours detected, reduced rate for grid stability`,
        icon: '⚠️'
      };
    } else if (gridLoad === 'Low' && solarAvailability > 70 && activeStations > 0) {
      return {
        status: 'optimal',
        message: `Charging ${activeStations} vehicle${activeStations > 1 ? 's' : ''} - Optimal conditions with high solar availability & low grid load`,
        icon: '✨'
      };
    } else if (solarAvailability < 30 && activeStations > 0) {
      return {
        status: 'info',
        message: `Charging ${activeStations} vehicle${activeStations > 1 ? 's' : ''} - Limited solar power, supplementing with grid`,
        icon: 'ℹ️'
      };
    } else if (activeStations > 0) {
      return {
        status: 'normal',
        message: `Charging ${activeStations} vehicle${activeStations > 1 ? 's' : ''} under normal conditions`,
        icon: '⚡'
      };
    } else {
      return {
        status: 'normal',
        message: 'Normal charging conditions - System ready',
        icon: '⚡'
      };
    }
  }

  // Machine Learning Simulation - Demand Prediction
  predictDemand(hour, dayOfWeek, historicalData) {
    // Simplified ML model simulation
    const weekendMultiplier = (dayOfWeek === 0 || dayOfWeek === 6) ? 0.8 : 1.0;
    
    // Peak hours prediction
    let demandScore = 0.5; // Base demand
    
    if (hour >= 8 && hour <= 10) {
      demandScore = 0.9; // Morning rush
    } else if (hour >= 17 && hour <= 20) {
      demandScore = 0.95; // Evening rush
    } else if (hour >= 11 && hour <= 16) {
      demandScore = 0.7; // Afternoon
    } else if (hour >= 0 && hour <= 6) {
      demandScore = 0.3; // Late night
    }

    return (demandScore * weekendMultiplier * 100).toFixed(1);
  }

  // Get comprehensive smart charging status
  getSmartChargingStatus(activeStations = 0, urgency = 'normal', detectedCars = 0) {
    const weather = this.getCurrentWeather();
    const solarAvailability = parseFloat(this.getSolarAvailability(weather));
    const gridLoad = this.getGridLoad();
    const hour = new Date().getHours();
    const dayOfWeek = new Date().getDay();
    
    const demandPrediction = this.predictDemand(hour, dayOfWeek);
    const recommendation = this.getChargingRecommendation(gridLoad, solarAvailability, detectedCars, activeStations);
    
    return {
      weather,
      solarAvailability: `${solarAvailability}%`,
      gridLoad,
      demandPrediction: `${demandPrediction}%`,
      recommendation,
      timestamp: new Date().toLocaleTimeString()
    };
  }
}

// Dynamic Load Balancer
export class LoadBalancer {
  static distributeLoad(stations, totalPower) {
    const activeStations = stations.filter(s => s.charging);
    if (activeStations.length === 0) return {};

    const distribution = {};
    const powerPerStation = totalPower / activeStations.length;

    activeStations.forEach(station => {
      distribution[station.id] = {
        allocatedPower: powerPerStation.toFixed(2),
        percentage: ((powerPerStation / totalPower) * 100).toFixed(1)
      };
    });

    return distribution;
  }

  static optimizePowerAllocation(stations, availablePower, urgencyLevels) {
    const allocation = {};
    let totalUrgencyScore = 0;

    // Calculate total urgency score
    stations.forEach(station => {
      const urgencyScore = urgencyLevels[station.id] || 1;
      totalUrgencyScore += urgencyScore;
    });

    // Allocate power proportionally to urgency
    stations.forEach(station => {
      const urgencyScore = urgencyLevels[station.id] || 1;
      const allocatedPower = (availablePower * urgencyScore) / totalUrgencyScore;
      
      allocation[station.id] = {
        power: allocatedPower.toFixed(2),
        urgencyScore,
        percentage: ((urgencyScore / totalUrgencyScore) * 100).toFixed(1)
      };
    });

    return allocation;
  }
}
