(function(global) {
  'use strict';

  class EventEngine {
    constructor(framework) {
      this.name = 'events';
      this.framework = framework;
      this.eventQueue = [];
      this.eventHistory = [];
    }

    get state() { return this.framework.state; }
    get eventBus() { return this.framework.eventBus; }

    init() {
      this.eventBus.on('world:turn', () => this.processTurn());
      this.initEventState();
    }

    initEventState() {
      this.state.world.events = [];
    }

    processTurn() {
      this.processQueue();
      this.cleanupExpired();
    }

    queueEvent(eventDef, delay = 0) {
      const event = {
        ...eventDef,
        id: eventDef.id + '_' + Date.now(),
        scheduledTurn: this.state.meta.turn + delay,
        processed: false,
        active: false
      };

      this.eventQueue.push(event);
      return event;
    }

    processQueue() {
      const dueEvents = this.eventQueue.filter(e => 
        !e.processed && this.state.meta.turn >= e.scheduledTurn
      );

      dueEvents.forEach(event => {
        if (Math.random() < (event.trigger?.probability || 0.5)) {
          this.triggerEvent(event);
        }
        event.processed = true;
      });

      this.eventQueue = this.eventQueue.filter(e => !e.processed);
    }

    triggerEvent(event) {
      event.active = true;
      event.startedAt = this.state.meta.turn;
      
      if (event.duration) {
        event.endsAt = this.state.meta.turn + 
          (event.duration.min + Math.floor(Math.random() * (event.duration.max - event.duration.min)));
      }

      this.applyEventEffects(event);
      
      this.eventHistory.push(event);
      this.state.world.events.push(event);
      
      this.eventBus.emit(`event:${event.type}:started`, { event });
      this.eventBus.emit('event:triggered', { event });

      return event;
    }

    applyEventEffects(event) {
      const effects = event.effects || {};

      if (effects.prosperityMod) {
        const tradeSystem = this.framework.getModule('trade');
        if (tradeSystem && effects.affectedCities) {
          effects.affectedCities.forEach(cityId => {
            tradeSystem.updateCityProsperity(cityId, effects.prosperityMod);
          });
        }
      }

      if (effects.reputationBonus) {
        this.state.player.reputation = Math.min(100, 
          this.state.player.reputation + effects.reputationBonus);
      }

      if (effects.goldBonus) {
        this.state.player.gold += effects.goldBonus;
      }
    }

    cleanupExpired() {
      const now = this.state.meta.turn;
      
      this.state.world.events.forEach(event => {
        if (event.active && event.endsAt && now >= event.endsAt) {
          event.active = false;
          event.endedAt = now;
          this.eventBus.emit(`event:${event.type}:ended`, { event });
        }
      });
    }

    getActiveEvents() {
      return this.state.world.events.filter(e => e.active);
    }

    getEventHistory() {
      return this.eventHistory;
    }

    getActiveWars() {
      return this.getActiveEvents().filter(e => e.type === 'war');
    }

    hasActiveWar(cityId) {
      return this.getActiveWars().some(war => 
        war.effects?.affectedCities?.includes(cityId)
      );
    }

    getWarRiskModifier(origin, dest) {
      let modifier = 1;
      
      this.getActiveWars().forEach(war => {
        const affected = war.effects?.affectedCities || [];
        const affectsOrigin = affected.includes(origin);
        const affectsDest = affected.includes(dest);
        
        if (affectsOrigin || affectsDest) {
          modifier *= war.effects.riskMultiplier || 1.5;
        }
      });

      return modifier;
    }

    createEventFromTemplate(templateId, overrides = {}) {
      const { HISTORICAL_EVENTS } = SilkRoadData;
      const template = HISTORICAL_EVENTS.find(e => e.id === templateId);
      
      if (!template) {
        throw new Error(`Unknown event template: ${templateId}`);
      }

      return { ...template, ...overrides };
    }

    update(deltaTime) {
    }

    dispose() {
      this.eventQueue = [];
      this.eventHistory = [];
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { EventEngine };
  } else {
    global.EventEngine = EventEngine;
  }

})(typeof window !== 'undefined' ? window : global);
