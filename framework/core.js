class EventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
    return () => this.off(event, callback);
  }

  off(event, callback) {
    if (!this.listeners.has(event)) return;
    const callbacks = this.listeners.get(event);
    const idx = callbacks.indexOf(callback);
    if (idx >= 0) callbacks.splice(idx, 1);
  }

  emit(event, data = {}) {
    if (!this.listeners.has(event)) return;
    this.listeners.get(event).forEach(cb => {
      try { cb(data); } catch (e) { console.error(`Event error [${event}]:`, e); }
    });
  }
}

class Module {
  constructor(name, framework) {
    this.name = name;
    this.framework = framework;
    this.enabled = true;
  }

  get state() { return this.framework.state; }
  get eventBus() { return this.framework.eventBus; }
  get db() { return this.framework.db; }

  init() {}
  update(deltaTime) {}
  dispose() {}
}

class HistoricalFramework {
  constructor(options = {}) {
    this.options = {
      persistence: true,
      dbPath: './silkroad.db',
      ...options
    };

    this.eventBus = new EventBus();
    this.modules = new Map();
    this.state = this.createInitialState();
    this.running = false;
    this.lastTime = 0;
  }

  createInitialState() {
    return {
      meta: {
        version: '2.0.0',
        createdAt: Date.now(),
        turn: 1,
        paused: false
      },
      player: {
        gold: 1000,
        reputation: 50,
        dynasty: null
      },
      world: {
        cities: {},
        market: {},
        politics: {},
        terrain: {},
        events: [],
        caravans: []
      }
    };
  }

  registerModule(moduleClass, ...args) {
    const module = new moduleClass(this, ...args);
    this.modules.set(module.name, module);
    return module;
  }

  getModule(name) {
    return this.modules.get(name);
  }

  async init() {
    this.emit('framework:init:before', {});
    for (const module of this.modules.values()) {
      if (module.enabled) {
        await module.init();
      }
    }
    this.emit('framework:init:after', {});
    return this;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.emit('framework:start', {});
    this.loop();
  }

  stop() {
    this.running = false;
    this.emit('framework:stop', {});
  }

  loop() {
    if (!this.running) return;

    const now = performance.now();
    const delta = (now - this.lastTime) / 1000;
    this.lastTime = now;

    if (!this.state.meta.paused) {
      this.update(delta);
    }

    requestAnimationFrame(() => this.loop());
  }

  update(deltaTime) {
    this.emit('framework:update:before', { deltaTime });
    for (const module of this.modules.values()) {
      if (module.enabled) {
        module.update(deltaTime);
      }
    }
    this.emit('framework:update:after', { deltaTime });
  }

  nextTurn() {
    this.state.meta.turn++;
    this.emit('world:turn', { turn: this.state.meta.turn });
  }

  emit(event, data) {
    this.eventBus.emit(event, data);
  }

  on(event, callback) {
    return this.eventBus.on(event, callback);
  }

  dispose() {
    this.stop();
    for (const module of this.modules.values()) {
      module.dispose();
    }
    this.modules.clear();
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { EventBus, Module, HistoricalFramework };
}
