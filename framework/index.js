(function(global) {
  'use strict';

  function createSilkRoadGame(options = {}) {
    const framework = new HistoricalFramework(options);

    framework.registerModule(TradeSystem);
    framework.registerModule(PoliticalSystem);
    framework.registerModule(TerrainSystem);
    framework.registerModule(EventEngine);
    framework.registerModule(PersistenceSystem);

    return framework;
  }

  class SilkRoadGame {
    constructor(options = {}) {
      this.framework = createSilkRoadGame(options);
      this.initialized = false;
    }

    get state() { return this.framework.state; }
    get eventBus() { return this.framework.eventBus; }
    get modules() { return this.framework.modules; }

    get trade() { return this.framework.getModule('trade'); }
    get political() { return this.framework.getModule('political'); }
    get terrain() { return this.framework.getModule('terrain'); }
    get events() { return this.framework.getModule('events'); }
    get persistence() { return this.framework.getModule('persistence'); }

    async init() {
      await this.framework.init();
      this.initialized = true;
      return this;
    }

    start() {
      if (!this.initialized) {
        this.framework.start();
      }
      return this;
    }

    stop() {
      this.framework.stop();
      return this;
    }

    nextTurn() {
      this.framework.nextTurn();
      return this;
    }

    selectDynasty(dynastyId) {
      return this.political.setDynasty(dynastyId);
    }

    sendCaravan(origin, dest, goods, quantity) {
      return this.trade.createCaravan(origin, dest, goods, quantity);
    }

    calculateProfit(origin, dest, goods, quantity) {
      return this.trade.calculateProfit(origin, dest, goods, quantity);
    }

    calculateRisk(origin, dest) {
      return this.political.calculateRisk(origin, dest);
    }

    on(event, callback) {
      return this.framework.on(event, callback);
    }

    emit(event, data) {
      this.framework.emit(event, data);
    }

    dispose() {
      this.framework.dispose();
      this.initialized = false;
    }
  }

  global.SilkRoadGame = SilkRoadGame;
  global.createSilkRoadGame = createSilkRoadGame;

})(typeof window !== 'undefined' ? window : global);
