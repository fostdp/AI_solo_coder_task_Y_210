const DYNASTIES = {
  han: {
    id: 'han',
    name: '西汉',
    period: '前202-8年',
    description: '丝绸之路开创时期，丝绸贸易繁荣',
    modifiers: {
      silk: 1.3,
      spice: 0.9
    },
    routeSafety: 0.8,
    events: ['匈奴入侵', '张骞出使西域']
  },
  tang: {
    id: 'tang',
    name: '唐朝',
    period: '618-907年',
    description: '盛世大唐，贸易达到鼎盛',
    modifiers: {
      silk: 1.1,
      spice: 1.2,
      tea: 1.3
    },
    routeSafety: 0.9,
    events: ['安史之乱', '突厥叛乱', '玄奘西行']
  },
  song: {
    id: 'song',
    name: '宋朝',
    period: '960-1279年',
    description: '海上丝路兴起，瓷器茶叶走俏',
    modifiers: {
      silk: 1.0,
      tea: 1.4,
      porcelain: 1.3
    },
    routeSafety: 0.7,
    events: ['宋辽战争', '海上贸易繁荣']
  },
  yuan: {
    id: 'yuan',
    name: '元朝',
    period: '1271-1368年',
    description: '蒙古帝国时期，欧亚大陆畅通无阻',
    modifiers: {
      spice: 1.3,
      gem: 1.2,
      fur: 1.2
    },
    routeSafety: 0.95,
    events: ['汗国内战', '马可波罗来华']
  },
  ming: {
    id: 'ming',
    name: '明朝',
    period: '1368-1644年',
    description: '郑和下西洋，贸易范围扩展',
    modifiers: {
      silk: 1.2,
      porcelain: 1.4,
      tea: 1.1
    },
    routeSafety: 0.75,
    events: ['倭寇侵扰', '郑和下西洋']
  }
};

const GOODS = {
  silk: {
    id: 'silk',
    name: '丝绸',
    icon: '🧵',
    basePrice: 50,
    weight: 1,
    category: 'luxury',
    origins: ['changan', 'luoyang', 'hangzhou'],
    demand: {
      rome: 1.8,
      constantinople: 1.6,
      samarkand: 1.5
    }
  },
  spice: {
    id: 'spice',
    name: '香料',
    icon: '🌿',
    basePrice: 80,
    weight: 0.5,
    category: 'luxury',
    origins: ['malacca', 'calicut', 'persia'],
    demand: {
      changan: 1.7,
      luoyang: 1.6,
      rome: 1.5
    }
  },
  tea: {
    id: 'tea',
    name: '茶叶',
    icon: '🍵',
    basePrice: 40,
    weight: 2,
    category: 'consumable',
    origins: ['hangzhou', 'fuzhou', 'chengdu'],
    demand: {
      rome: 1.6,
      constantinople: 1.4,
      samarkand: 1.5
    }
  },
  porcelain: {
    id: 'porcelain',
    name: '瓷器',
    icon: '🏺',
    basePrice: 70,
    weight: 3,
    category: 'luxury',
    origins: ['jingdezhen', 'hangzhou'],
    demand: {
      rome: 1.9,
      constantinople: 1.7,
      baghdad: 1.5
    }
  },
  gem: {
    id: 'gem',
    name: '宝石',
    icon: '💎',
    basePrice: 200,
    weight: 0.2,
    category: 'luxury',
    origins: ['samarkand', 'persia', 'india'],
    demand: {
      changan: 1.8,
      rome: 1.6,
      constantinople: 1.7
    }
  },
  fur: {
    id: 'fur',
    name: '皮毛',
    icon: '🦊',
    basePrice: 60,
    weight: 2,
    category: 'material',
    origins: ['novgorod', 'siberia'],
    demand: {
      changan: 1.5,
      baghdad: 1.4,
      constantinople: 1.3
    }
  },
  wine: {
    id: 'wine',
    name: '葡萄酒',
    icon: '🍷',
    basePrice: 45,
    weight: 3,
    category: 'consumable',
    origins: ['rome', 'constantinople', 'persia'],
    demand: {
      changan: 1.6,
      luoyang: 1.5
    }
  },
  horse: {
    id: 'horse',
    name: '战马',
    icon: '🐎',
    basePrice: 150,
    weight: 10,
    category: 'military',
    origins: ['samarkand', 'mongolia'],
    demand: {
      changan: 1.7,
      luoyang: 1.6
    }
  }
};

const CITIES = {
  changan: {
    id: 'changan',
    name: '长安',
    region: 'east',
    baseProsperity: 80,
    coordinates: { x: 720, y: 270 },
    specialties: ['silk'],
    culture: 'chinese'
  },
  luoyang: {
    id: 'luoyang',
    name: '洛阳',
    region: 'east',
    baseProsperity: 75,
    coordinates: { x: 680, y: 290 },
    specialties: ['silk'],
    culture: 'chinese'
  },
  hangzhou: {
    id: 'hangzhou',
    name: '杭州',
    region: 'east',
    baseProsperity: 70,
    coordinates: { x: 740, y: 340 },
    specialties: ['silk', 'tea', 'porcelain'],
    culture: 'chinese'
  },
  jingdezhen: {
    id: 'jingdezhen',
    name: '景德镇',
    region: 'east',
    baseProsperity: 55,
    coordinates: { x: 690, y: 365 },
    specialties: ['porcelain'],
    culture: 'chinese'
  },
  fuzhou: {
    id: 'fuzhou',
    name: '福州',
    region: 'east',
    baseProsperity: 60,
    coordinates: { x: 730, y: 395 },
    specialties: ['tea'],
    culture: 'chinese'
  },
  chengdu: {
    id: 'chengdu',
    name: '成都',
    region: 'east',
    baseProsperity: 65,
    coordinates: { x: 610, y: 330 },
    specialties: ['tea'],
    culture: 'chinese'
  },
  dunhuang: {
    id: 'dunhuang',
    name: '敦煌',
    region: 'central',
    baseProsperity: 50,
    coordinates: { x: 570, y: 240 },
    specialties: [],
    culture: 'central_asian'
  },
  samarkand: {
    id: 'samarkand',
    name: '撒马尔罕',
    region: 'central',
    baseProsperity: 65,
    coordinates: { x: 420, y: 270 },
    specialties: ['gem', 'horse'],
    culture: 'central_asian'
  },
  persia: {
    id: 'persia',
    name: '波斯',
    region: 'west',
    baseProsperity: 70,
    coordinates: { x: 320, y: 310 },
    specialties: ['spice', 'gem', 'wine'],
    culture: 'persian'
  },
  baghdad: {
    id: 'baghdad',
    name: '巴格达',
    region: 'west',
    baseProsperity: 68,
    coordinates: { x: 280, y: 330 },
    specialties: [],
    culture: 'arabic'
  },
  constantinople: {
    id: 'constantinople',
    name: '君士坦丁堡',
    region: 'west',
    baseProsperity: 75,
    coordinates: { x: 185, y: 280 },
    specialties: ['wine'],
    culture: 'byzantine'
  },
  rome: {
    id: 'rome',
    name: '罗马',
    region: 'west',
    baseProsperity: 80,
    coordinates: { x: 80, y: 300 },
    specialties: ['wine'],
    culture: 'roman'
  },
  india: {
    id: 'india',
    name: '印度',
    region: 'south',
    baseProsperity: 60,
    coordinates: { x: 450, y: 370 },
    specialties: ['gem', 'spice'],
    culture: 'indian'
  },
  calicut: {
    id: 'calicut',
    name: '卡利卡特',
    region: 'south',
    baseProsperity: 55,
    coordinates: { x: 420, y: 410 },
    specialties: ['spice'],
    culture: 'indian'
  },
  malacca: {
    id: 'malacca',
    name: '马六甲',
    region: 'south',
    baseProsperity: 50,
    coordinates: { x: 540, y: 440 },
    specialties: ['spice'],
    culture: 'southeast_asian'
  },
  siberia: {
    id: 'siberia',
    name: '西伯利亚',
    region: 'north',
    baseProsperity: 35,
    coordinates: { x: 500, y: 100 },
    specialties: ['fur'],
    culture: 'nomadic'
  },
  novgorod: {
    id: 'novgorod',
    name: '诺夫哥罗德',
    region: 'north',
    baseProsperity: 45,
    coordinates: { x: 200, y: 110 },
    specialties: ['fur'],
    culture: 'russian'
  },
  mongolia: {
    id: 'mongolia',
    name: '蒙古',
    region: 'north',
    baseProsperity: 40,
    coordinates: { x: 600, y: 170 },
    specialties: ['horse'],
    culture: 'nomadic'
  }
};

const TERRAIN_ZONES = {
  deserts: [
    { id: 'taklamakan', name: '塔克拉玛干沙漠', bounds: { x1: 520, y1: 180, x2: 640, y2: 260 }, waterCost: 0.15, riskMod: 1.2 },
    { id: 'central_asian', name: '中亚沙漠', bounds: { x1: 380, y1: 240, x2: 520, y2: 300 }, waterCost: 0.12, riskMod: 1.15 },
    { id: 'persian', name: '波斯沙漠', bounds: { x1: 240, y1: 280, x2: 380, y2: 340 }, waterCost: 0.10, riskMod: 1.1 }
  ],
  mountains: [
    { id: 'tianshan', name: '天山山脉', bounds: { x1: 480, y1: 160, x2: 600, y2: 220 }, movementMod: 0.8, riskMod: 1.3 }
  ],
  oasis: [
    { id: 'dunhuang_oasis', name: '敦煌绿洲', city: 'dunhuang', waterMod: 0.5 },
    { id: 'samarkand_oasis', name: '撒马尔罕绿洲', city: 'samarkand', waterMod: 0.5 }
  ],
  seas: [
    { id: 'mediterranean', name: '地中海', bounds: { x1: 0, y1: 200, x2: 400, y2: 400 } },
    { id: 'indian_ocean', name: '印度洋', bounds: { x1: 400, y1: 400, x2: 750, y2: 550 } }
  ]
};

const HISTORICAL_EVENTS = [
  {
    id: 'xiongnu_invasion',
    name: '匈奴入侵',
    dynasty: 'han',
    type: 'war',
    trigger: { turnInterval: [3, 6], probability: 0.7 },
    effects: {
      riskMultiplier: 1.8,
      affectedCities: ['changan', 'dunhuang', 'mongolia'],
      prosperityMod: -10
    },
    duration: { min: 2, max: 4 },
    description: '匈奴入侵边境，丝绸之路风险大增！'
  },
  {
    id: 'an_shi_rebellion',
    name: '安史之乱',
    dynasty: 'tang',
    type: 'war',
    trigger: { turnInterval: [2, 5], probability: 0.8 },
    effects: {
      riskMultiplier: 2.2,
      affectedCities: ['changan', 'luoyang', 'dunhuang'],
      prosperityMod: -15
    },
    duration: { min: 3, max: 5 },
    description: '安史之乱爆发，北方大乱，商队被劫风险剧增！'
  },
  {
    id: 'turkic_rebellion',
    name: '突厥叛乱',
    dynasty: 'tang',
    type: 'war',
    trigger: { turnInterval: [5, 8], probability: 0.6 },
    effects: {
      riskMultiplier: 1.6,
      affectedCities: ['dunhuang', 'samarkand'],
      prosperityMod: -8
    },
    duration: { min: 2, max: 3 },
    description: '突厥叛乱，中亚商路受阻！'
  },
  {
    id: 'song_liao_war',
    name: '宋辽战争',
    dynasty: 'song',
    type: 'war',
    trigger: { turnInterval: [3, 5], probability: 0.7 },
    effects: {
      riskMultiplier: 1.7,
      affectedCities: ['changan', 'luoyang'],
      prosperityMod: -12
    },
    duration: { min: 3, max: 5 },
    description: '宋辽战争爆发，北方商路动荡！'
  },
  {
    id: 'khanate_civil_war',
    name: '汗国内战',
    dynasty: 'yuan',
    type: 'war',
    trigger: { turnInterval: [5, 8], probability: 0.6 },
    effects: {
      riskMultiplier: 1.5,
      affectedCities: ['samarkand', 'persia', 'mongolia'],
      prosperityMod: -10
    },
    duration: { min: 2, max: 4 },
    description: '蒙古汗国内战，各地动荡不安！'
  },
  {
    id: 'wokou_raids',
    name: '倭寇侵扰',
    dynasty: 'ming',
    type: 'war',
    trigger: { turnInterval: [4, 6], probability: 0.7 },
    effects: {
      riskMultiplier: 1.6,
      affectedCities: ['hangzhou', 'fuzhou', 'malacca'],
      prosperityMod: -10
    },
    duration: { min: 3, max: 5 },
    description: '倭寇猖獗，海上贸易受阻！'
  },
  {
    id: 'regional_conflict',
    name: '地区冲突',
    dynasty: 'all',
    type: 'war',
    trigger: { turnInterval: [5, 10], probability: 0.5 },
    effects: {
      riskMultiplier: 1.4,
      affectedCities: ['persia', 'baghdad'],
      prosperityMod: -5
    },
    duration: { min: 1, max: 3 },
    description: '地区冲突爆发，商路风险上升！'
  },
  {
    id: 'zhang_qian_mission',
    name: '张骞出使西域',
    dynasty: 'han',
    type: 'diplomatic',
    trigger: { turnInterval: [4, 7], probability: 0.4 },
    effects: {
      prosperityMod: 15,
      affectedCities: ['dunhuang', 'samarkand'],
      riskMultiplier: 0.8
    },
    duration: { min: 3, max: 5 },
    description: '张骞出使西域，丝绸之路繁荣！'
  },
  {
    id: 'xuanzang_pilgrimage',
    name: '玄奘西行',
    dynasty: 'tang',
    type: 'cultural',
    trigger: { turnInterval: [3, 6], probability: 0.3 },
    effects: {
      reputationBonus: 20,
      prosperityMod: 5,
      affectedCities: ['changan', 'india']
    },
    duration: { min: 2, max: 3 },
    description: '玄奘西行取经，文化交流促进贸易！'
  },
  {
    id: 'marco_polo_visit',
    name: '马可波罗来华',
    dynasty: 'yuan',
    type: 'cultural',
    trigger: { turnInterval: [4, 7], probability: 0.35 },
    effects: {
      tradeBonus: 1.2,
      affectedCities: ['changan', 'rome']
    },
    duration: { min: 3, max: 5 },
    description: '马可波罗来华，东西方贸易激增！'
  }
];

const TRADE_ROUTES = [
  { id: 'silk_road_land', name: '陆上丝绸之路', cities: ['changan', 'dunhuang', 'samarkand', 'persia', 'baghdad', 'constantinople', 'rome'], type: 'land' },
  { id: 'maritime_route', name: '海上丝绸之路', cities: ['changan', 'luoyang', 'hangzhou', 'malacca', 'calicut', 'india', 'persia'], type: 'sea' },
  { id: 'northern_route', name: '北方草原丝路', cities: ['siberia', 'mongolia', 'changan', 'dunhuang', 'samarkand', 'persia'], type: 'land' },
  { id: 'european_route', name: '欧洲商路', cities: ['novgorod', 'constantinople', 'persia', 'samarkand', 'dunhuang', 'changan'], type: 'land' }
];

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DYNASTIES, GOODS, CITIES, TERRAIN_ZONES, HISTORICAL_EVENTS, TRADE_ROUTES };
} else {
  window.DYNASTIES = DYNASTIES;
  window.GOODS = GOODS;
  window.CITIES = CITIES;
  window.TERRAIN_ZONES = TERRAIN_ZONES;
  window.HISTORICAL_EVENTS = HISTORICAL_EVENTS;
  window.TRADE_ROUTES = TRADE_ROUTES;
}
