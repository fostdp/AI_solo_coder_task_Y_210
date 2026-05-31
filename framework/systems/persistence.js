(function(global) {
  'use strict';

  class PersistenceSystem {
    constructor(framework, options = {}) {
      this.name = 'persistence';
      this.framework = framework;
      this.options = {
        autoSave: true,
        autoSaveInterval: 30000,
        endpoint: '/api',
        ...options
      };
      this.autoSaveTimer = null;
    }

    get state() { return this.framework.state; }
    get eventBus() { return this.framework.eventBus; }

    init() {
      this.eventBus.on('trade:complete', (data) => this.saveTrade(data));
      this.eventBus.on('political:event_started', (data) => this.saveEvent(data));
      this.eventBus.on('framework:stop', () => this.saveState());
      
      if (this.options.autoSave) {
        this.startAutoSave();
      }
    }

    startAutoSave() {
      if (this.autoSaveTimer) return;
      this.autoSaveTimer = setInterval(() => {
        this.saveState().catch(console.error);
      }, this.options.autoSaveInterval);
    }

    stopAutoSave() {
      if (this.autoSaveTimer) {
        clearInterval(this.autoSaveTimer);
        this.autoSaveTimer = null;
      }
    }

    async saveState() {
      const stateData = {
        dynasty: this.state.player.dynasty?.id,
        gold: this.state.player.gold,
        reputation: this.state.player.reputation,
        turn: this.state.meta.turn,
        cityStates: this.state.world.cities
      };

      try {
        const response = await fetch(`${this.options.endpoint}/gamestate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(stateData)
        });
        const result = await response.json();
        this.eventBus.emit('persistence:saved', { type: 'gamestate', result });
        return result;
      } catch (error) {
        console.error('Failed to save game state:', error);
        throw error;
      }
    }

    async loadState() {
      try {
        const response = await fetch(`${this.options.endpoint}/gamestate/latest`);
        const saved = await response.json();
        
        if (saved && saved.dynasty) {
          const { DYNASTIES } = SilkRoadData;
          this.state.player.dynasty = DYNASTIES[saved.dynasty] || null;
          this.state.player.gold = saved.gold;
          this.state.player.reputation = saved.reputation;
          this.state.meta.turn = saved.turn;
          
          if (saved.city_states) {
            this.state.world.cities = { ...saved.city_states };
          }

          this.eventBus.emit('persistence:loaded', { type: 'gamestate', data: saved });
          return saved;
        }
      } catch (error) {
        console.error('Failed to load game state:', error);
      }
      return null;
    }

    async saveTrade(tradeData) {
      const { caravan, profit, buyPrice, sellPrice, waterCost } = tradeData;
      const { CITIES, GOODS } = SilkRoadData;

      const data = {
        dynasty: this.state.player.dynasty?.id,
        origin: CITIES[caravan.origin].name,
        destination: CITIES[caravan.dest].name,
        goods: GOODS[caravan.goods].name,
        goodsId: caravan.goods,
        quantity: caravan.quantity,
        buyPrice,
        sellPrice,
        profit,
        waterCost,
        riskEvent: null
      };

      try {
        const response = await fetch(`${this.options.endpoint}/trade`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        const result = await response.json();
        this.eventBus.emit('persistence:saved', { type: 'trade', result });
        return result;
      } catch (error) {
        console.error('Failed to save trade:', error);
        throw error;
      }
    }

    async saveEvent(eventData) {
      const { event } = eventData;
      
      const data = {
        dynasty: this.state.player.dynasty?.id,
        eventType: event.type,
        eventName: event.name,
        eventId: event.id,
        affectedCities: event.effects?.affectedCities || [],
        riskMultiplier: event.effects?.riskMultiplier || 1,
        turn: this.state.meta.turn
      };

      try {
        const response = await fetch(`${this.options.endpoint}/event`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        const result = await response.json();
        this.eventBus.emit('persistence:saved', { type: 'event', result });
        return result;
      } catch (error) {
        console.error('Failed to save event:', error);
        throw error;
      }
    }

    async saveSnapshot() {
      const data = {
        dynasty: this.state.player.dynasty?.id,
        cityProsperity: this.state.world.cities,
        marketPrices: this.state.world.market,
        caravans: this.state.world.caravans.map(c => ({
          id: c.id,
          origin: c.origin,
          dest: c.dest,
          goods: c.goods,
          progress: c.progress
        }))
      };

      try {
        const response = await fetch(`${this.options.endpoint}/snapshot`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data)
        });
        const result = await response.json();
        return result;
      } catch (error) {
        console.error('Failed to save snapshot:', error);
        throw error;
      }
    }

    async getTradeStats() {
      try {
        const response = await fetch(`${this.options.endpoint}/trades/stats`);
        return await response.json();
      } catch (error) {
        console.error('Failed to get trade stats:', error);
        return [];
      }
    }

    async getTradeFlow(goodsId = null) {
      try {
        const url = goodsId 
          ? `${this.options.endpoint}/trades/flow?goods=${goodsId}`
          : `${this.options.endpoint}/trades/flow`;
        const response = await fetch(url);
        return await response.json();
      } catch (error) {
        console.error('Failed to get trade flow:', error);
        return [];
      }
    }

    async getRiskAnalysis() {
      try {
        const response = await fetch(`${this.options.endpoint}/analysis/risk`);
        return await response.json();
      } catch (error) {
        console.error('Failed to get risk analysis:', error);
        return [];
      }
    }

    async clearAll() {
      try {
        const response = await fetch(`${this.options.endpoint}/gamestate`, {
          method: 'DELETE'
        });
        return await response.json();
      } catch (error) {
        console.error('Failed to clear data:', error);
        throw error;
      }
    }

    dispose() {
      this.stopAutoSave();
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { PersistenceSystem };
  } else {
    global.PersistenceSystem = PersistenceSystem;
  }

})(typeof window !== 'undefined' ? window : global);
