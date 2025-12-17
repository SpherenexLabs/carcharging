/**
 * Smart Grid Integration Engine
 * Implements grid communication, energy storage, and flow optimization
 */

// Smart Grid Communication Interface
export class SmartGridCommunicator {
  constructor() {
    this.gridOperatorEndpoint = 'smart-grid-operator';
    this.communicationStatus = 'connected';
    this.lastSync = new Date();
  }

  // Simulate grid operator communication
  sendGridStatus(stationData, energyFlow) {
    const message = {
      timestamp: new Date().toISOString(),
      totalLoad: energyFlow.totalLoad,
      renewableGeneration: energyFlow.renewableGeneration,
      gridDraw: energyFlow.gridDraw,
      activeStations: energyFlow.activeStations,
      status: 'operational'
    };

    // Simulated grid acknowledgment
    return {
      acknowledged: true,
      gridDirective: this.getGridDirective(message),
      timestamp: new Date().toISOString()
    };
  }

  getGridDirective(currentStatus) {
    const hour = new Date().getHours();
    
    // Peak hours - reduce load
    if ((hour >= 8 && hour <= 10) || (hour >= 18 && hour <= 21)) {
      return {
        action: 'reduce_load',
        priority: 'high',
        message: 'Peak demand period - Reduce charging load by 30%',
        targetReduction: 30
      };
    }
    // Off-peak - maximize charging
    else if (hour >= 22 || hour <= 6) {
      return {
        action: 'maximize_charging',
        priority: 'medium',
        message: 'Off-peak period - Maximize renewable energy usage',
        targetIncrease: 25
      };
    }
    // Normal operation
    else {
      return {
        action: 'maintain',
        priority: 'normal',
        message: 'Normal grid conditions - Maintain current operations',
        targetReduction: 0
      };
    }
  }

  // Get grid health metrics
  getGridHealth() {
    const hour = new Date().getHours();
    let capacity = 85;
    let stability = 95;

    // Peak hours strain
    if ((hour >= 8 && hour <= 10) || (hour >= 18 && hour <= 21)) {
      capacity = 65;
      stability = 80;
    }
    // Off-peak optimal
    else if (hour >= 22 || hour <= 6) {
      capacity = 95;
      stability = 98;
    }

    return {
      capacity: capacity,
      stability: stability,
      frequency: (50 + (Math.random() * 0.2 - 0.1)).toFixed(2), // 50Hz ± 0.1
      voltage: (230 + (Math.random() * 10 - 5)).toFixed(1), // 230V ± 5
      status: capacity > 80 ? 'Healthy' : capacity > 60 ? 'Stressed' : 'Critical'
    };
  }
}

// Energy Storage System Manager
export class EnergyStorageManager {
  constructor() {
    this.batteryCapacity = 100; // kWh
    this.currentCharge = 70; // 70% charged initially
    this.minCharge = 20; // Minimum reserve
    this.maxCharge = 95; // Maximum safe charge
    this.chargingRate = 25; // kW
    this.dischargingRate = 30; // kW
  }

  // Get current battery status
  getBatteryStatus() {
    return {
      capacity: this.batteryCapacity,
      currentCharge: this.currentCharge.toFixed(1),
      chargePercentage: ((this.currentCharge / this.batteryCapacity) * 100).toFixed(1),
      availableEnergy: Math.max(0, this.currentCharge - this.minCharge).toFixed(1),
      chargingRate: this.chargingRate,
      dischargingRate: this.dischargingRate,
      status: this.getChargeStatus(),
      estimatedRuntime: this.calculateRuntime()
    };
  }

  getChargeStatus() {
    const percentage = (this.currentCharge / this.batteryCapacity) * 100;
    if (percentage >= 80) return 'Optimal';
    if (percentage >= 50) return 'Good';
    if (percentage >= 30) return 'Fair';
    return 'Low';
  }

  calculateRuntime() {
    const available = Math.max(0, this.currentCharge - this.minCharge);
    const hours = available / this.dischargingRate;
    return hours.toFixed(1);
  }

  // Charge battery during off-peak hours
  chargeBattery(solarAvailable, gridAvailable, duration = 1) {
    const hour = new Date().getHours();
    const isOffPeak = hour >= 22 || hour <= 6;
    
    let chargeAmount = 0;
    let source = 'None';

    // Prioritize solar charging
    if (solarAvailable > 0) {
      chargeAmount = Math.min(
        this.chargingRate * (duration / 60),
        solarAvailable,
        this.maxCharge - this.currentCharge
      );
      source = 'Solar';
    }
    // Use grid during off-peak
    else if (isOffPeak && gridAvailable > 0) {
      chargeAmount = Math.min(
        this.chargingRate * (duration / 60),
        this.maxCharge - this.currentCharge
      );
      source = 'Grid (Off-Peak)';
    }

    if (chargeAmount > 0) {
      this.currentCharge = Math.min(this.maxCharge, this.currentCharge + chargeAmount);
    }

    return {
      charged: chargeAmount.toFixed(2),
      source: source,
      newLevel: this.currentCharge.toFixed(1)
    };
  }

  // Discharge battery during peak hours
  dischargeBattery(demand, duration = 1) {
    const hour = new Date().getHours();
    const isPeak = (hour >= 8 && hour <= 10) || (hour >= 18 && hour <= 21);
    
    if (!isPeak) {
      return {
        discharged: 0,
        reason: 'Not peak hours - Battery reserved',
        available: (this.currentCharge - this.minCharge).toFixed(1)
      };
    }

    const maxDischarge = Math.min(
      this.dischargingRate * (duration / 60),
      this.currentCharge - this.minCharge,
      demand
    );

    if (maxDischarge > 0) {
      this.currentCharge = Math.max(this.minCharge, this.currentCharge - maxDischarge);
    }

    return {
      discharged: maxDischarge.toFixed(2),
      reason: 'Peak demand - Supporting grid',
      remainingCharge: this.currentCharge.toFixed(1)
    };
  }

  // Simulate natural charge/discharge over time
  simulateTimeProgression(solarAvailable, gridLoad) {
    const hour = new Date().getHours();
    
    // Off-peak: charge from grid
    if (hour >= 22 || hour <= 6) {
      const chargeResult = this.chargeBattery(solarAvailable, 50, 5);
      return { action: 'charging', ...chargeResult };
    }
    // Peak: discharge to support grid
    else if ((hour >= 8 && hour <= 10) || (hour >= 18 && hour <= 21)) {
      const dischargeResult = this.dischargeBattery(gridLoad, 5);
      return { action: 'discharging', ...dischargeResult };
    }
    // Normal: solar charging if available
    else if (solarAvailable > 10) {
      const chargeResult = this.chargeBattery(solarAvailable, 0, 5);
      return { action: 'solar_charging', ...chargeResult };
    }
    
    return { action: 'idle', reason: 'Maintaining current charge' };
  }
}

// Energy Flow Optimizer
export class EnergyFlowOptimizer {
  constructor() {
    this.gridCommunicator = new SmartGridCommunicator();
    this.storageManager = new EnergyStorageManager();
  }

  // Calculate optimal energy distribution
  optimizeEnergyFlow(solarGeneration, totalDemand, activeStations) {
    const batteryStatus = this.storageManager.getBatteryStatus();
    const gridHealth = this.gridCommunicator.getGridHealth();
    const gridDirective = this.gridCommunicator.getGridDirective({
      totalLoad: totalDemand,
      renewableGeneration: solarGeneration
    });

    // Energy source prioritization
    let solarUsed = Math.min(solarGeneration, totalDemand);
    let batteryUsed = 0;
    let gridUsed = 0;

    let remainingDemand = totalDemand - solarUsed;

    // Use battery during peak hours if available
    const hour = new Date().getHours();
    const isPeak = (hour >= 8 && hour <= 10) || (hour >= 18 && hour <= 21);
    
    if (isPeak && remainingDemand > 0 && parseFloat(batteryStatus.availableEnergy) > 0) {
      batteryUsed = Math.min(remainingDemand, parseFloat(batteryStatus.availableEnergy));
      remainingDemand -= batteryUsed;
    }

    // Fill remaining demand from grid
    gridUsed = remainingDemand;

    // Calculate surplus solar for battery charging
    let solarSurplus = solarGeneration - solarUsed;
    let batteryCharging = 0;

    if (solarSurplus > 0 && parseFloat(batteryStatus.chargePercentage) < 95) {
      batteryCharging = Math.min(
        solarSurplus,
        this.storageManager.chargingRate,
        this.storageManager.maxCharge - this.storageManager.currentCharge
      );
    }

    return {
      sources: {
        solar: {
          generated: solarGeneration.toFixed(2),
          used: solarUsed.toFixed(2),
          surplus: solarSurplus.toFixed(2),
          percentage: ((solarUsed / totalDemand) * 100).toFixed(1)
        },
        battery: {
          used: batteryUsed.toFixed(2),
          charging: batteryCharging.toFixed(2),
          status: batteryStatus.status,
          level: batteryStatus.chargePercentage,
          percentage: ((batteryUsed / totalDemand) * 100).toFixed(1)
        },
        grid: {
          used: gridUsed.toFixed(2),
          health: gridHealth.status,
          capacity: gridHealth.capacity,
          percentage: ((gridUsed / totalDemand) * 100).toFixed(1)
        }
      },
      totalDemand: totalDemand.toFixed(2),
      renewablePercentage: (((solarUsed + batteryUsed) / totalDemand) * 100).toFixed(1),
      gridDirective: gridDirective,
      efficiency: this.calculateEfficiency(solarUsed, batteryUsed, gridUsed, totalDemand)
    };
  }

  calculateEfficiency(solar, battery, grid, total) {
    // Higher efficiency with more renewable usage
    const renewableRatio = (solar + battery) / total;
    const efficiency = 75 + (renewableRatio * 20); // 75-95% range
    return efficiency.toFixed(1);
  }

  // Get comprehensive grid integration status
  getGridIntegrationStatus(inforData, activeStations) {
    const solarPower = parseFloat(inforData.P || 2.5);
    const totalDemand = activeStations * 3.5; // 3.5kW per station
    
    const energyFlow = this.optimizeEnergyFlow(solarPower, totalDemand, activeStations);
    const gridHealth = this.gridCommunicator.getGridHealth();
    const batteryStatus = this.storageManager.getBatteryStatus();
    
    // Simulate battery progression
    this.storageManager.simulateTimeProgression(solarPower, totalDemand);

    return {
      energyFlow: energyFlow,
      gridHealth: gridHealth,
      batteryStatus: batteryStatus,
      communication: {
        status: 'Connected',
        lastSync: new Date().toLocaleTimeString(),
        protocol: 'IEC 61850',
        latency: (Math.random() * 10 + 5).toFixed(1) + ' ms'
      },
      timestamp: new Date().toLocaleTimeString()
    };
  }
}

export default {
  SmartGridCommunicator,
  EnergyStorageManager,
  EnergyFlowOptimizer
};
