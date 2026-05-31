(function(global) {
  'use strict';

  class TradeSystem {
    constructor(framework) {
      this.name = 'trade';
      this.framework = framework;
      this.pricingEngine = new PricingEngine(framework);
      this.caravanManager = new CaravanManager(framework);
    }

    get state() { return this.framework.state; }
    get eventBus() { return this.framework.eventBus; }

    init() {
      this.eventBus.on('world:turn', () => this.updateMarket());
      this.eventBus.on('caravan:arrive', (data) => this.completeTrade(data));
      
      this.initMarket();
      this.caravanManager.init();
    }

    initMarket() {
      const { CITIES, GOODS } = SilkRoadData;
      this.state.world.market = {};
      
      Object.keys(CITIES).forEach(cityId => {
        this.state.world.market[cityId] = {};
        Object.keys(GOODS).forEach(goodsId => {
          this.state.world.market[cityId][goodsId] = this.calculateBasePrice(cityId, goodsId);
        });
      });
    }

    calculateBasePrice(cityId, goodsId) {
      const { CITIES, GOODS } = SilkRoadData;
      const city = CITIES[cityId];
      const goods = GOODS[goodsId];
      
      const isOrigin = goods.origins.includes(cityId);
      const demandFactor = goods.demand[cityId] || 1.0;
      const prosperityMod = (city.baseProsperity / 100) * 0.3 + 0.85;
      const random = 0.85 + Math.random() * 0.3;
      
      return goods.basePrice * (isOrigin ? 0.6 : demandFactor) * prosperityMod * random;
    }

    updateMarket() {
      const { CITIES, GOODS } = SilkRoadData;
      
      Object.keys(CITIES).forEach(cityId => {
        Object.keys(GOODS).forEach(goodsId => {
          const change = (Math.random() - 0.45) * 0.15;
          const current = this.state.world.market[cityId][goodsId];
          const base = this.calculateBasePrice(cityId, goodsId);
          
          this.state.world.market[cityId][goodsId] = current * (1 + change);
          this.state.world.market[cityId][goodsId] = 
            this.state.world.market[cityId][goodsId] * 0.9 + base * 0.1;
          
          this.state.world.market[cityId][goodsId] = Math.max(
            GOODS[goodsId].basePrice * 0.3,
            Math.min(GOODS[goodsId].basePrice * 3, this.state.world.market[cityId][goodsId])
          );
        });
      });

      this.eventBus.emit('market:updated', {});
    }

    getBuyPrice(cityId, goodsId) {
      if (!this.state.world.market || !this.state.world.market[cityId]) {
        this.initMarket();
      }
      const dynasty = this.state.player.dynasty;
      let price = this.state.world.market[cityId][goodsId];
      
      if (dynasty && dynasty.modifiers && dynasty.modifiers[goodsId]) {
        price *= dynasty.modifiers[goodsId];
      }
      
      return price;
    }

    getSellPrice(cityId, goodsId) {
      if (!this.state.world.market || !this.state.world.market[cityId]) {
        this.initMarket();
      }
      const dynasty = this.state.player.dynasty;
      let price = this.state.world.market[cityId][goodsId];
      
      if (dynasty && dynasty.modifiers && dynasty.modifiers[goodsId]) {
        price *= dynasty.modifiers[goodsId];
      }
      
      return price;
    }

    createCaravan(origin, destination, goods, quantity) {
      return this.caravanManager.create(origin, destination, goods, quantity);
    }

    completeTrade(data) {
      const { caravan } = data;
      const buyPrice = caravan.buyPrice;
      const sellPrice = this.getSellPrice(caravan.dest, caravan.goods);
      
      const politicalSystem = this.framework.getModule('political');
      const terrainSystem = this.framework.getModule('terrain');
      
      let eventEffect = 0;
      if (politicalSystem) {
        const riskMod = politicalSystem.getRiskModifier(caravan.origin, caravan.dest);
        if (Math.random() < riskMod * 0.3) {
          const events = ['bandit', 'storm', 'tariff', 'peace', 'boom', 'diplomatic'];
          const eventTypes = {
            bandit: { name: '强盗袭击', effect: -0.5, desc: '遭遇沙漠强盗，损失惨重！' },
            storm: { name: '沙尘暴', effect: -0.3, desc: '遭遇沙尘暴，货物受损！' },
            tariff: { name: '关税重', effect: -0.15, desc: '重税减少了利润。' },
            peace: { name: '和平商路', effect: 0.2, desc: '路途平安！' },
            boom: { name: '热销', effect: 0.3, desc: '货物热销！' },
            diplomatic: { name: '外交赏赐', effect: 0.25, desc: '获得赏赐！' }
          };
          const eventType = events[Math.floor(Math.random() * events.length)];
          const event = eventTypes[eventType];
          eventEffect = event.effect;
          
          if (event.effect < 0) {
            this.eventBus.emit('trade:risk_event', { caravan, event });
          }
        }
      }
      
      let waterCost = 0;
      if (terrainSystem) {
        waterCost = terrainSystem.calculateWaterCost(caravan.origin, caravan.dest, caravan.quantity);
      }
      
      const revenue = caravan.quantity * sellPrice * (1 + eventEffect);
      const cost = caravan.quantity * buyPrice + waterCost;
      const profit = revenue - cost;
      
      this.state.player.gold += revenue;
      
      const repChange = profit > 0 ? Math.min(5, profit / 200) : Math.max(-3, profit / 300);
      this.state.player.reputation = Math.max(0, Math.min(100, this.state.player.reputation + repChange));
      
      this.updateCityProsperity(caravan.origin, Math.abs(profit) / 200);
      this.updateCityProsperity(caravan.dest, Math.abs(profit) / 100);
      
      this.eventBus.emit('trade:complete', {
        caravan,
        buyPrice,
        sellPrice,
        profit,
        revenue,
        cost,
        waterCost
      });
      
      return { profit, revenue, cost, waterCost };
    }

    updateCityProsperity(cityId, amount) {
      if (!this.state.world.cities[cityId]) {
        const { CITIES } = SilkRoadData;
        this.state.world.cities[cityId] = { prosperity: CITIES[cityId].baseProsperity };
      }
      this.state.world.cities[cityId].prosperity = Math.min(100, 
        this.state.world.cities[cityId].prosperity + amount);
    }

    calculateProfit(origin, dest, goods, quantity) {
      const buyPrice = this.getBuyPrice(origin, goods);
      const sellPrice = this.getSellPrice(dest, goods);
      
      const terrainSystem = this.framework.getModule('terrain');
      const waterCost = terrainSystem ? terrainSystem.calculateWaterCost(origin, dest, quantity) : 0;
      
      const cost = buyPrice * quantity + waterCost;
      const revenue = sellPrice * quantity;
      
      return {
        buyPrice,
        sellPrice,
        waterCost,
        cost,
        revenue,
        profit: revenue - cost
      };
    }

    update(deltaTime) {
      this.caravanManager.update(deltaTime);
    }
  }

  class PricingEngine {
    constructor(framework) {
      this.framework = framework;
    }

    getMarketPrice(cityId, goodsId) {
      return this.framework.state.world.market[cityId]?.[goodsId];
    }

    getPriceHistory(cityId, goodsId, days = 30) {
      return [];
    }
  }

  class CaravanManager {
    constructor(framework) {
      this.framework = framework;
      this.caravans = [];
    }

    init() {
      this.framework.state.world.caravans = this.caravans;
    }

    create(origin, destination, goods, quantity) {
      const { CITIES, GOODS } = SilkRoadData;
      
      const caravan = {
        id: Date.now() + Math.random(),
        origin,
        dest: destination,
        goods,
        goodsName: GOODS[goods].name,
        quantity,
        buyPrice: this.framework.getModule('trade').getBuyPrice(origin, goods),
        progress: 0,
        speed: 1.2 + Math.random() * 0.6,
        position: { ...CITIES[origin].coordinates },
        trail: [{ ...CITIES[origin].coordinates }]
      };

      this.caravans.push(caravan);
      
      this.framework.eventBus.emit('caravan:created', { caravan });
      
      return caravan;
    }

    update(deltaTime) {
      const { CITIES } = SilkRoadData;
      const arrived = [];

      this.caravans.forEach(caravan => {
        caravan.progress += caravan.speed * 0.002;
        
        const origin = CITIES[caravan.origin];
        const dest = CITIES[caravan.dest];
        const t = caravan.progress;
        
        const midX = (origin.coordinates.x + dest.coordinates.x) / 2;
        const midY = Math.min(origin.coordinates.y, dest.coordinates.y) - 40;
        
        caravan.position.x = (1-t)*(1-t)*origin.coordinates.x + 2*(1-t)*t*midX + t*t*dest.coordinates.x;
        caravan.position.y = (1-t)*(1-t)*origin.coordinates.y + 2*(1-t)*t*midY + t*t*dest.coordinates.y;
        
        if (Math.random() < 0.1) {
          caravan.trail.push({ x: caravan.position.x, y: caravan.position.y });
          if (caravan.trail.length > 30) {
            caravan.trail.shift();
          }
        }
        
        if (caravan.progress >= 1) {
          caravan.progress = 1;
          arrived.push(caravan);
        }
      });

      arrived.forEach(caravan => {
        this.framework.eventBus.emit('caravan:arrive', { caravan });
        this.remove(caravan.id);
      });
    }

    remove(caravanId) {
      const index = this.caravans.findIndex(c => c.id === caravanId);
      if (index >= 0) {
        this.caravans.splice(index, 1);
      }
    }

    getActiveCaravans() {
      return this.caravans;
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TradeSystem, PricingEngine, CaravanManager };
  } else {
    global.TradeSystem = TradeSystem;
    global.PricingEngine = PricingEngine;
    global.CaravanManager = CaravanManager;
  }

})(typeof window !== 'undefined' ? window : global);
