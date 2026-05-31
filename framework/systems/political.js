(function(global) {
  'use strict';

  class PoliticalSystem {
    constructor(framework) {
      this.name = 'political';
      this.framework = framework;
      this.activeEvents = [];
      this.dynastyRelations = new Map();
    }

    get state() { return this.framework.state; }
    get eventBus() { return this.framework.eventBus; }

    init() {
      this.eventBus.on('world:turn', () => this.processTurnEvents());
      this.initPoliticalState();
    }

    initPoliticalState() {
      this.state.world.politics = {
        dynasty: null,
        routeSafety: 0.8,
        diplomacy: {},
        activeWars: []
      };
    }

    setDynasty(dynastyId) {
      const { DYNASTIES } = SilkRoadData;
      const dynasty = DYNASTIES[dynastyId];
      
      if (!dynasty) {
        throw new Error(`Unknown dynasty: ${dynastyId}`);
      }

      this.state.player.dynasty = dynasty;
      this.state.world.politics.dynasty = dynastyId;
      this.state.world.politics.routeSafety = dynasty.routeSafety;
      
      this.scheduleNextEvent();
      
      this.eventBus.emit('political:dynasty_changed', { dynasty });
      
      return dynasty;
    }

    getCurrentDynasty() {
      return this.state.player.dynasty;
    }

    processTurnEvents() {
      this.cleanupExpiredEvents();
      this.checkScheduledEvents();
      this.updateCityEffects();
    }

    scheduleNextEvent() {
      const dynasty = this.getCurrentDynasty();
      if (!dynasty) return;

      const { HISTORICAL_EVENTS } = SilkRoadData;
      const availableEvents = HISTORICAL_EVENTS.filter(e => 
        e.dynasty === dynasty.id || e.dynasty === 'all'
      );

      if (availableEvents.length > 0) {
        const event = availableEvents[Math.floor(Math.random() * availableEvents.length)];
        const delay = event.trigger.turnInterval[0] + 
          Math.floor(Math.random() * (event.trigger.turnInterval[1] - event.trigger.turnInterval[0]));
        
        this.nextScheduledEvent = {
          event,
          triggerTurn: this.state.meta.turn + delay
        };
      }
    }

    checkScheduledEvents() {
      if (!this.nextScheduledEvent) {
        this.scheduleNextEvent();
        return;
      }

      if (this.state.meta.turn >= this.nextScheduledEvent.triggerTurn) {
        const event = this.nextScheduledEvent.event;
        
        if (Math.random() < event.trigger.probability) {
          this.triggerEvent(event);
        }
        
        this.scheduleNextEvent();
      }
    }

    triggerEvent(eventDef) {
      const event = {
        ...eventDef,
        id: eventDef.id + '_' + Date.now(),
        startedAt: this.state.meta.turn,
        endsAt: this.state.meta.turn + 
          (eventDef.duration.min + Math.floor(Math.random() * (eventDef.duration.max - eventDef.duration.min))),
        active: true
      };

      this.activeEvents.push(event);
      
      this.eventBus.emit('political:event_started', { event });
      
      return event;
    }

    cleanupExpiredEvents() {
      const expired = this.activeEvents.filter(e => 
        e.active && this.state.meta.turn >= e.endsAt
      );

      expired.forEach(event => {
        event.active = false;
        this.eventBus.emit('political:event_ended', { event });
      });

      this.activeEvents = this.activeEvents.filter(e => e.active);
    }

    updateCityEffects() {
      this.activeEvents.forEach(event => {
        if (event.effects.prosperityMod) {
          event.effects.affectedCities.forEach(cityId => {
            if (this.framework.getModule('trade')) {
              const trade = this.framework.getModule('trade');
              trade.updateCityProsperity(cityId, event.effects.prosperityMod / 100);
            }
          });
        }
      });
    }

    getRiskModifier(origin, dest) {
      let modifier = 1;
      
      const dynasty = this.getCurrentDynasty();
      if (dynasty) {
        modifier *= (1.5 - dynasty.routeSafety);
      }

      this.activeEvents.forEach(event => {
        if (event.effects.riskMultiplier) {
          const affectsOrigin = event.effects.affectedCities.includes(origin);
          const affectsDest = event.effects.affectedCities.includes(dest);
          
          if (affectsOrigin || affectsDest) {
            modifier *= event.effects.riskMultiplier;
          } else {
            const { CITIES } = SilkRoadData;
            const originCity = CITIES[origin];
            const destCity = CITIES[dest];
            for (const affectedCity of event.effects.affectedCities) {
              const affected = CITIES[affectedCity];
              if (!affected) continue;
              
              const distToOrigin = Math.sqrt(
                Math.pow(originCity.coordinates.x - affected.coordinates.x, 2) +
                Math.pow(originCity.coordinates.y - affected.coordinates.y, 2)
              );
              const distToDest = Math.sqrt(
                Math.pow(destCity.coordinates.x - affected.coordinates.x, 2) +
                Math.pow(destCity.coordinates.y - affected.coordinates.y, 2)
              );
              
              if (Math.min(distToOrigin, distToDest) < 200) {
                modifier *= (event.effects.riskMultiplier * 0.8);
                break;
              }
            }
          }
        }
      });

      return modifier;
    }

    getActiveWars() {
      return this.activeEvents.filter(e => e.type === 'war' && e.active);
    }

    getActiveEvents() {
      return this.activeEvents.filter(e => e.active);
    }

    calculateRisk(origin, dest) {
      const { CITIES } = SilkRoadData;
      const originCity = CITIES[origin];
      const destCity = CITIES[dest];
      
      const distance = Math.sqrt(
        Math.pow(originCity.coordinates.x - destCity.coordinates.x, 2) +
        Math.pow(originCity.coordinates.y - destCity.coordinates.y, 2)
      );

      const baseRisk = distance / 1000;
      const riskMod = this.getRiskModifier(origin, dest);
      
      return Math.max(0.05, Math.min(0.7, baseRisk * riskMod));
    }

    update(deltaTime) {
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PoliticalSystem };
  } else {
    global.PoliticalSystem = PoliticalSystem;
  }

})(typeof window !== 'undefined' ? window : global);
