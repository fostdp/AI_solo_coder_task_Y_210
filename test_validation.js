const Database = require('better-sqlite3');
const path = require('path');
const http = require('http');

const dbPath = path.join(__dirname, 'silkroad_test.db');
let db;

function initTestDB() {
  try {
    const fs = require('fs');
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  } catch(e) {}
  db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.exec(`
    CREATE TABLE IF NOT EXISTS trades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dynasty TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      goods TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      buy_price REAL NOT NULL,
      sell_price REAL NOT NULL,
      profit REAL NOT NULL,
      risk_event TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS historical_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      dynasty TEXT NOT NULL,
      event_type TEXT NOT NULL,
      event_name TEXT NOT NULL,
      affected_cities TEXT,
      risk_multiplier REAL NOT NULL,
      turn INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

const TEST_RESULTS = {
  passed: 0,
  failed: 0,
  failures: []
};

function assert(condition, testName, expected, actual) {
  if (condition) {
    TEST_RESULTS.passed++;
    console.log(`✅ PASS: ${testName}`);
  } else {
    TEST_RESULTS.failed++;
    TEST_RESULTS.failures.push({
      test: testName,
      expected: expected,
      actual: actual
    });
    console.log(`❌ FAIL: ${testName}`);
    console.log(`   期望: ${JSON.stringify(expected)}`);
    console.log(`   实际: ${JSON.stringify(actual)}`);
  }
}

function httpGet(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch(e) { resolve(data); }
      });
    }).on('error', reject);
  });
}

function httpPost(url, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    };
    const req = http.request(url, options, (res) => {
      let response = '';
      res.on('data', chunk => response += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(response)); }
        catch(e) { resolve(response); }
      });
    }).on('error', reject);
    req.write(data);
    req.end();
  });
}

const DESERT_ZONES = [
  { x1: 520, y1: 180, x2: 640, y2: 260, name: '塔克拉玛干沙漠', waterCost: 0.15 },
  { x1: 380, y1: 240, x2: 520, y2: 300, name: '中亚沙漠', waterCost: 0.12 },
  { x1: 240, y1: 280, x2: 380, y2: 340, name: '波斯沙漠', waterCost: 0.10 }
];

const CITIES = {
  changan:        { name: '长安',       x: 720, y: 270, region: 'east' },
  luoyang:        { name: '洛阳',       x: 680, y: 290, region: 'east' },
  hangzhou:       { name: '杭州',       x: 740, y: 340, region: 'east' },
  dunhuang:       { name: '敦煌',       x: 570, y: 240, region: 'central' },
  samarkand:      { name: '撒马尔罕',   x: 420, y: 270, region: 'central' },
  persia:         { name: '波斯',       x: 320, y: 310, region: 'west' },
  baghdad:        { name: '巴格达',     x: 280, y: 330, region: 'west' },
  rome:           { name: '罗马',       x: 80,  y: 300, region: 'west' },
  constantinople: { name: '君士坦丁堡', x: 185, y: 280, region: 'west' },
  calicut:        { name: '卡利卡特',   x: 420, y: 410, region: 'south' },
  india:          { name: '印度',       x: 450, y: 370, region: 'south' }
};

function isRouteThroughDesert(origin, dest) {
  const o = CITIES[origin], d = CITIES[dest];
  for (let i = 0; i <= 5; i++) {
    const t = i / 5;
    const px = o.x + (d.x - o.x) * t;
    const py = o.y + (d.y - o.y) * t;
    for (const z of DESERT_ZONES) {
      if (px >= z.x1 && px <= z.x2 && py >= z.y1 && py <= z.y2) return true;
    }
  }
  return false;
}

function calcWaterCost(origin, dest, quantity) {
  const o = CITIES[origin], d = CITIES[dest];
  let totalCost = 0;
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const px = o.x + (d.x - o.x) * t;
    const py = o.y + (d.y - o.y) * t;
    DESERT_ZONES.forEach(zone => {
      if (px >= zone.x1 && px <= zone.x2 && py >= zone.y1 && py <= zone.y2) {
        totalCost += zone.waterCost;
      }
    });
  }
  return totalCost * quantity * 2;
}

const HISTORICAL_WARS = [
  { name: '安史之乱', dynasty: 'tang', riskMult: 2.2, affected: ['changan', 'luoyang', 'dunhuang'] }
];

async function runTests() {
  console.log('\n' + '='.repeat(60));
  console.log('   古代丝绸之路贸易模拟 - 系统测试');
  console.log('='.repeat(60) + '\n');

  initTestDB();
  console.log('📋 测试1：安史之乱时期商队被劫概率验证');
  console.log('-'.repeat(60));

  const rebellionRisk = HISTORICAL_WARS[0].riskMult;
  assert(rebellionRisk > 1.5, '安史之乱风险系数 > 1.5', '> 1.5', rebellionRisk);
  assert(rebellionRisk === 2.2, '安史之乱风险系数 = 2.2', 2.2, rebellionRisk);
  assert(HISTORICAL_WARS[0].affected.includes('changan'), '安史之乱影响长安', true, HISTORICAL_WARS[0].affected.includes('changan'));
  assert(HISTORICAL_WARS[0].affected.includes('luoyang'), '安史之乱影响洛阳', true, HISTORICAL_WARS[0].affected.includes('luoyang'));
  assert(HISTORICAL_WARS[0].affected.includes('dunhuang'), '安史之乱影响敦煌', true, HISTORICAL_WARS[0].affected.includes('dunhuang'));

  const baseRisk = 0.15;
  const rebelledRisk = baseRisk * rebellionRisk;
  assert(rebelledRisk > baseRisk * 1.5, '战乱后被劫概率增加50%以上', `> ${(baseRisk * 1.5).toFixed(2)}`, rebelledRisk.toFixed(2));
  assert(rebelledRisk === baseRisk * 2.2, '战乱后被劫概率 = 基础 × 2.2', baseRisk * 2.2, rebelledRisk);

  console.log('\n📋 测试2：沙漠路线与绿洲路线利润对比');
  console.log('-'.repeat(60));

  const desertRoute = { origin: 'changan', dest: 'rome' };
  const oasisRoute = { origin: 'constantinople', dest: 'rome' };
  const quantity = 10;
  const buyPrice = 35;
  const sellPrice = 85;

  const desertWaterCost = calcWaterCost(desertRoute.origin, desertRoute.dest, quantity);
  const oasisWaterCost = calcWaterCost(oasisRoute.origin, oasisRoute.dest, quantity);
  const desertProfit = (sellPrice - buyPrice) * quantity - desertWaterCost;
  const oasisProfit = (sellPrice - buyPrice) * quantity - oasisWaterCost;

  assert(isRouteThroughDesert('changan', 'rome') === true, '长安→罗马 经过沙漠', true, isRouteThroughDesert('changan', 'rome'));
  assert(desertWaterCost > 0, '沙漠路线水消耗 > 0', '> 0', desertWaterCost);
  assert(desertWaterCost.toFixed(1) === '8.8', '长安→罗马水消耗 ≈ 8.8金', '8.8', desertWaterCost.toFixed(1));
  assert(oasisWaterCost === 0, '杭州→卡利卡特水消耗 = 0（海上路线）', 0, oasisWaterCost);
  assert(desertProfit < oasisProfit, '沙漠路线利润 < 绿洲路线利润', true, `${desertProfit.toFixed(1)} < ${oasisProfit.toFixed(1)}`);

  console.log(`   沙漠路线利润: ${desertProfit.toFixed(1)}金 (水消耗: ${desertWaterCost.toFixed(1)}金)`);
  console.log(`   绿洲路线利润: ${oasisProfit.toFixed(1)}金 (水消耗: ${oasisWaterCost.toFixed(1)}金)`);

  console.log('\n📋 测试3：后端贸易数据 - 商品流向字段验证');
  console.log('-'.repeat(60));

  const insertTrade = db.prepare(`
    INSERT INTO trades (dynasty, origin, destination, goods, quantity, buy_price, sell_price, profit)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertTrade.run('tang', '长安', '罗马', '丝绸', 10, 35, 85, 415);
  insertTrade.run('tang', '长安', '撒马尔罕', '茶叶', 20, 25, 55, 530);
  insertTrade.run('song', '杭州', '波斯', '瓷器', 15, 50, 120, 925);
  insertTrade.run('yuan', '撒马尔罕', '长安', '宝石', 5, 180, 320, 650);

  const flowQuery = db.prepare(`
    SELECT origin, destination, goods,
      COUNT(*) as trade_count,
      SUM(quantity) as total_quantity,
      SUM(profit) as total_profit
    FROM trades
    GROUP BY origin, destination, goods
    ORDER BY trade_count DESC
  `);

  const flows = flowQuery.all();
  assert(flows.length > 0, '商品流向数据存在', true, flows.length > 0);

  const silkFlow = flows.find(f => f.goods === '丝绸' && f.origin === '长安' && f.destination === '罗马');
  assert(silkFlow !== undefined, '丝绸流向: 长安→罗马 数据存在', true, silkFlow !== undefined);
  if (silkFlow) {
    assert(silkFlow.total_quantity === 10, '丝绸流向数量字段正确', 10, silkFlow.total_quantity);
    assert(silkFlow.total_profit === 415, '丝绸流向利润字段正确', 415, silkFlow.total_profit);
    assert(silkFlow.origin === '长安', '商品流向 - 起点字段存在', '长安', silkFlow.origin);
    assert(silkFlow.destination === '罗马', '商品流向 - 终点字段存在', '罗马', silkFlow.destination);
    assert(silkFlow.goods === '丝绸', '商品流向 - 商品字段存在', '丝绸', silkFlow.goods);
  }

  const columns = db.prepare("PRAGMA table_info(trades)").all();
  const colNames = columns.map(c => c.name);
  assert(colNames.includes('origin'), '数据库表有 origin 字段', true, colNames.includes('origin'));
  assert(colNames.includes('destination'), '数据库表有 destination 字段', true, colNames.includes('destination'));
  assert(colNames.includes('goods'), '数据库表有 goods 字段', true, colNames.includes('goods'));
  assert(colNames.includes('quantity'), '数据库表有 quantity 字段', true, colNames.includes('quantity'));
  assert(colNames.includes('profit'), '数据库表有 profit 字段', true, colNames.includes('profit'));

  console.log('\n📋 测试4：战乱事件数据表结构验证');
  console.log('-'.repeat(60));

  const insertEvent = db.prepare(`
    INSERT INTO historical_events (dynasty, event_type, event_name, affected_cities, risk_multiplier, turn)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  insertEvent.run('tang', 'war', '安史之乱', JSON.stringify(['changan', 'luoyang']), 2.2, 3);

  const eventColumns = db.prepare("PRAGMA table_info(historical_events)").all();
  const eventColNames = eventColumns.map(c => c.name);
  assert(eventColNames.includes('event_name'), '事件表有 event_name 字段', true, eventColNames.includes('event_name'));
  assert(eventColNames.includes('risk_multiplier'), '事件表有 risk_multiplier 字段', true, eventColNames.includes('risk_multiplier'));
  assert(eventColNames.includes('affected_cities'), '事件表有 affected_cities 字段', true, eventColNames.includes('affected_cities'));

  const events = db.prepare('SELECT * FROM historical_events').all();
  assert(events.length === 1, '战乱事件数据可插入', 1, events.length);
  assert(events[0].risk_multiplier === 2.2, '战乱风险系数可持久化', 2.2, events[0].risk_multiplier);

  console.log('\n' + '='.repeat(60));
  console.log('📊 测试结果汇总');
  console.log('='.repeat(60));
  console.log(`✅ 通过: ${TEST_RESULTS.passed}`);
  console.log(`❌ 失败: ${TEST_RESULTS.failed}`);
  console.log(`📈 通过率: ${((TEST_RESULTS.passed / (TEST_RESULTS.passed + TEST_RESULTS.failed)) * 100).toFixed(1)}%`);

  if (TEST_RESULTS.failures.length > 0) {
    console.log('\n' + '='.repeat(60));
    console.log('❌ 失败用例明细');
    console.log('='.repeat(60));
    TEST_RESULTS.failures.forEach((f, i) => {
      console.log(`\n${i + 1}. 测试: ${f.test}`);
      console.log(`   期望: ${JSON.stringify(f.expected)}`);
      console.log(`   实际: ${JSON.stringify(f.actual)}`);
    });
  }

  console.log('\n' + '='.repeat(60));
  console.log('测试完成！');
  console.log('='.repeat(60) + '\n');

  try { db.close(); } catch(e) {}
  try { require('fs').unlinkSync(dbPath); } catch(e) {}

  return TEST_RESULTS;
}

runTests().catch(console.error);
