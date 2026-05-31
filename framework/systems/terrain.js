(function(global) {
  'use strict';

  class TerrainSystem {
    constructor(framework) {
      this.name = 'terrain';
      this.framework = framework;
      this.terrainCache = new Map();
    }

    get state() { return this.framework.state; }
    get eventBus() { return this.framework.eventBus; }

    init() {
      this.eventBus.on('caravan:created', (data) => this.onCaravanCreated(data));
      this.initTerrainState();
    }

    initTerrainState() {
      this.state.world.terrain = {
        zones: {},
        modifiers: {}
      };
    }

    onCaravanCreated(data) {
      const { caravan } = data;
      const terrainCosts = this.calculateTerrainEffects(caravan.origin, caravan.dest);
      
      caravan.terrainEffects = terrainCosts;
      
      if (terrainCosts.desertCrossing) {
        this.eventBus.emit('terrain:desert_crossing', { caravan, waterCost: terrainCosts.waterCost });
      }
    }

    calculateTerrainEffects(origin, dest) {
      const cacheKey = `${origin}_${dest}`;
      if (this.terrainCache.has(cacheKey)) {
        return this.terrainCache.get(cacheKey);
      }

      const { CITIES, TERRAIN_ZONES } = SilkRoadData;
      const originCity = CITIES[origin];
      const destCity = CITIES[dest];

      let waterCost = 0;
      let movementMod = 1;
      let riskMod = 1;
      let desertCrossing = false;

      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = originCity.coordinates.x + (destCity.coordinates.x - originCity.coordinates.x) * t;
        const y = originCity.coordinates.y + (destCity.coordinates.y - originCity.coordinates.y) * t;

        TERRAIN_ZONES.deserts.forEach(desert => {
          if (this.isInZone(x, y, desert.bounds)) {
            waterCost += desert.waterCost;
            riskMod *= desert.riskMod;
            desertCrossing = true;
          }
        });

        TERRAIN_ZONES.mountains.forEach(mountain => {
          if (this.isInZone(x, y, mountain.bounds)) {
            movementMod *= mountain.movementMod;
            riskMod *= mountain.riskMod;
          }
        });
      }

      TERRAIN_ZONES.oasis.forEach(oasis => {
        if (oasis.city === origin || oasis.city === dest) {
          waterCost *= oasis.waterMod;
        }
      });

      const effects = {
        waterCost,
        movementMod,
        riskMod,
        desertCrossing,
        zones: this.getCrossedZones(origin, dest)
      };

      this.terrainCache.set(cacheKey, effects);
      return effects;
    }

    calculateWaterCost(origin, dest, quantity = 1) {
      const effects = this.calculateTerrainEffects(origin, dest);
      return effects.waterCost * quantity * 2;
    }

    getCrossedZones(origin, dest) {
      const { CITIES, TERRAIN_ZONES } = SilkRoadData;
      const originCity = CITIES[origin];
      const destCity = CITIES[dest];
      const zones = [];

      TERRAIN_ZONES.deserts.forEach(desert => {
        if (this.lineIntersectsZone(
          originCity.coordinates, destCity.coordinates, desert.bounds
        )) {
          zones.push({ type: 'desert', ...desert });
        }
      });

      TERRAIN_ZONES.mountains.forEach(mountain => {
        if (this.lineIntersectsZone(
          originCity.coordinates, destCity.coordinates, mountain.bounds
        )) {
          zones.push({ type: 'mountain', ...mountain });
        }
      });

      return zones;
    }

    isInZone(x, y, bounds) {
      return x >= bounds.x1 && x <= bounds.x2 && y >= bounds.y1 && y <= bounds.y2;
    }

    lineIntersectsZone(p1, p2, bounds) {
      const steps = 5;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = p1.x + (p2.x - p1.x) * t;
        const y = p1.y + (p2.y - p1.y) * t;
        if (this.isInZone(x, y, bounds)) return true;
      }
      return false;
    }

    getRouteType(origin, dest) {
      const { CITIES, TRADE_ROUTES } = SilkRoadData;
      
      for (const route of TRADE_ROUTES) {
        const originIdx = route.cities.indexOf(origin);
        const destIdx = route.cities.indexOf(dest);
        if (originIdx >= 0 && destIdx >= 0) {
          return route.type;
        }
      }
      
      const zones = this.getCrossedZones(origin, dest);
      const hasDesert = zones.some(z => z.type === 'desert');
      const hasMountain = zones.some(z => z.type === 'mountain');
      
      if (hasDesert && hasMountain) return 'mixed';
      if (hasDesert) return 'desert';
      if (hasMountain) return 'mountain';
      return 'plain';
    }

    getTerrainInfo(cityId) {
      const { CITIES, TERRAIN_ZONES } = SilkRoadData;
      const city = CITIES[cityId];
      if (!city) return null;

      const info = {
        deserts: [],
        mountains: [],
        oasis: null
      };

      TERRAIN_ZONES.deserts.forEach(desert => {
        const dist = this.distanceToZone(city.coordinates, desert.bounds);
        if (dist < 50) {
          info.deserts.push({ ...desert, proximity: dist });
        }
      });

      TERRAIN_ZONES.mountains.forEach(mountain => {
        const dist = this.distanceToZone(city.coordinates, mountain.bounds);
        if (dist < 50) {
          info.mountains.push({ ...mountain, proximity: dist });
        }
      });

      info.oasis = TERRAIN_ZONES.oasis.find(o => o.city === cityId) || null;

      return info;
    }

    distanceToZone(point, bounds) {
      const cx = (bounds.x1 + bounds.x2) / 2;
      const cy = (bounds.y1 + bounds.y2) / 2;
      return Math.sqrt(Math.pow(point.x - cx, 2) + Math.pow(point.y - cy, 2));
    }

    getDesertZones() {
      return SilkRoadData.TERRAIN_ZONES.deserts;
    }

    getMountainZones() {
      return SilkRoadData.TERRAIN_ZONES.mountains;
    }

    update(deltaTime) {
    }

    dispose() {
      this.terrainCache.clear();
    }
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { TerrainSystem };
  } else {
    global.TerrainSystem = TerrainSystem;
  }

})(typeof window !== 'undefined' ? window : global);
