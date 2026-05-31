(function() {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const MAP_W = 900;
  const MAP_H = 550;

  const game = new SilkRoadGame();

  class GameUI {
    constructor() {
      this.selectedCity = null;
      this.selectedGoods = null;
      this.game = game;
      this.particles = [];
      this.showHeatmap = true;
    }

    async init() {
      await this.game.init();
      this.game.start();

      this.bindEvents();
      this.setupEventListeners();
      this.renderDynastySelect();
      this.renderGoodsGrid();
      this.renderCitySelects();
      this.updateUI();

      await this.game.persistence.loadState();

      requestAnimationFrame(() => this.loop());
    }

    setupEventListeners() {
      this.game.on('trade:complete', (data) => this.onTradeComplete(data));
      this.game.on('caravan:created', (data) => this.onCaravanCreated(data));
      this.game.on('political:event_started', (data) => this.onEventStarted(data));
      this.game.on('political:event_ended', (data) => this.onEventEnded(data));
      this.game.on('market:updated', () => this.updatePreview());
    }

    bindEvents() {
      canvas.addEventListener('click', (e) => this.onCanvasClick(e));
      canvas.addEventListener('mousemove', (e) => this.onCanvasHover(e));

      document.getElementById('dynastySelect').addEventListener('change', (e) => this.onDynastyChange(e));
      document.getElementById('sendCaravanBtn').addEventListener('click', () => this.sendCaravan());
      document.getElementById('nextTurnBtn').addEventListener('click', () => this.nextTurn());
      document.getElementById('loadStatsBtn').addEventListener('click', () => this.loadStats());
      document.getElementById('showFlowBtn').addEventListener('click', () => this.showTradeFlow());
      document.getElementById('showRiskBtn').addEventListener('click', () => this.showRiskAnalysis());
      document.getElementById('newGameBtn').addEventListener('click', () => this.newGame());
      document.getElementById('eventCloseBtn').addEventListener('click', () => this.closeEventModal());
      document.getElementById('heatmapToggle').addEventListener('change', (e) => {
        this.showHeatmap = e.target.checked;
      });

      ['originCity','destCity','tradeGoods'].forEach(id => {
        document.getElementById(id).addEventListener('change', () => this.updatePreview());
      });
      document.getElementById('quantity').addEventListener('input', (e) => {
        document.getElementById('quantityDisplay').textContent = e.target.value;
        this.updatePreview();
      });
    }

    renderDynastySelect() {
      const sel = document.getElementById('dynastySelect');
      Object.values(SilkRoadData.DYNASTIES).forEach(d => {
        const opt = document.createElement('option');
        opt.value = d.id;
        opt.textContent = `${d.name} (${d.period})`;
        sel.appendChild(opt);
      });
    }

    renderGoodsGrid() {
      const grid = document.getElementById('goodsGrid');
      grid.innerHTML = Object.values(SilkRoadData.GOODS).map(g => {
        return `<div class="goods-chip" data-id="${g.id}">${g.icon} ${g.name}</div>`;
      }).join('');
      grid.querySelectorAll('.goods-chip').forEach(el => {
        el.addEventListener('click', () => {
          grid.querySelectorAll('.goods-chip').forEach(c => c.classList.remove('selected'));
          el.classList.add('selected');
          document.getElementById('tradeGoods').value = el.dataset.id;
          this.updatePreview();
        });
      });
    }

    renderCitySelects() {
      const opts = Object.keys(SilkRoadData.CITIES).map(k => {
        return `<option value="${k}">${SilkRoadData.CITIES[k].name}</option>`;
      }).join('');
      document.getElementById('originCity').innerHTML = opts;
      document.getElementById('destCity').innerHTML = opts;
      
      const keys = Object.keys(SilkRoadData.CITIES);
      if (keys.length > 1) {
        document.getElementById('destCity').value = keys[keys.length - 1];
      }
      
      const gopts = Object.values(SilkRoadData.GOODS).map(g => {
        return `<option value="${g.id}">${g.icon} ${g.name}</option>`;
      }).join('');
      document.getElementById('tradeGoods').innerHTML = gopts;
    }

    onDynastyChange(e) {
      const dynastyId = e.target.value;
      if (dynastyId) {
        const dynasty = this.game.selectDynasty(dynastyId);
        this.renderDynastyPanel(dynasty);
        this.addLog(`选择了 ${dynasty.name}，开始丝绸之路贸易之旅！`, 'info');
        this.game.persistence.saveState();
      } else {
        document.getElementById('dynastyPanel').innerHTML = '<p class="hint">选择一个朝代开始贸易之旅</p>';
      }
      this.updateUI();
      this.updatePreview();
    }

    renderDynastyPanel(dynasty) {
      const panel = document.getElementById('dynastyPanel');
      
      const bonuses = Object.entries(dynasty.modifiers || {}).map(([goodsId, mod]) => {
        const goods = SilkRoadData.GOODS[goodsId];
        if (goods) {
          const bonusPercent = ((mod - 1) * 100).toFixed(0);
          return `<div class="bonus-item"><span>${goods.icon} ${goods.name}</span><span class="positive">+${bonusPercent}%</span></div>`;
        }
        return '';
      }).join('');
      
      const eventsHtml = (dynasty.events || []).slice(0, 4).map(eventName => {
        const event = Object.values(SilkRoadData.HISTORICAL_EVENTS).find(e => e.name === eventName);
        if (event) {
          const riskIcon = event.type === 'war' ? '⚔️' : event.type === 'diplomatic' ? '🤝' : '📜';
          return `<div class="event-item">${riskIcon} ${event.name}</div>`;
        }
        return `<div class="event-item">📜 ${eventName}</div>`;
      }).join('');
      
      panel.innerHTML = `
        <div class="dynasty-header">
          <h4>${dynasty.name}</h4>
          <span class="dynasty-period">${dynasty.period}</span>
        </div>
        <p class="dynasty-desc">${dynasty.description}</p>
        
        <div class="dynasty-stats">
          <div class="stat-row">
            <span>🛡️ 路线安全</span>
            <span style="color:${dynasty.routeSafety > 0.8 ? '#32cd32' : dynasty.routeSafety > 0.6 ? '#ffd700' : '#ff4500'}">
              ${(dynasty.routeSafety * 100).toFixed(0)}%
            </span>
          </div>
        </div>
        
        ${bonuses ? `
        <div class="dynasty-bonuses">
          <h5>📈 贸易加成</h5>
          ${bonuses}
        </div>
        ` : ''}
        
        ${eventsHtml ? `
        <div class="dynasty-events">
          <h5>📜 历史事件</h5>
          ${eventsHtml}
        </div>
        ` : ''}
      `;
    }

    onCanvasClick(e) {
      const rect = canvas.getBoundingClientRect();
      const mx = (e.clientX - rect.left) * MAP_W / rect.width;
      const my = (e.clientY - rect.top) * MAP_H / rect.height;
      
      let found = null;
      Object.values(SilkRoadData.CITIES).forEach(c => {
        const d = Math.sqrt(Math.pow(mx - c.coordinates.x, 2) + Math.pow(my - c.coordinates.y, 2));
        if (d < 22) found = c.id;
      });
      
      if (found) {
        this.selectedCity = found;
        document.getElementById('originCity').value = found;
        this.showCityInfo(found);
        this.updatePreview();
      }
    }

    onCanvasHover(e) {
      const rect = canvas.getBoundingClientRect();
      const mx = (e.clientX - rect.left) * MAP_W / rect.width;
      const my = (e.clientY - rect.top) * MAP_H / rect.height;
      
      let hover = false;
      Object.values(SilkRoadData.CITIES).forEach(c => {
        const dist = Math.sqrt(Math.pow(mx - c.coordinates.x, 2) + Math.pow(my - c.coordinates.y, 2));
        if (dist < 22) hover = true;
      });
      canvas.style.cursor = hover ? 'pointer' : 'crosshair';
    }

    showCityInfo(cityId) {
      const c = SilkRoadData.CITIES[cityId];
      const cityState = this.game.state.world.cities[cityId] || { prosperity: c.baseProsperity };
      const pros = cityState.prosperity;
      
      const info = document.getElementById('cityInfo');
      const regionNames = { east: '东方', west: '西方', central: '中亚', south: '南亚', north: '北亚' };
      
      const terrain = this.game.terrain.getTerrainInfo(cityId);
      const inWar = this.game.events.hasActiveWar(cityId);
      
      const goodsHtml = Object.values(SilkRoadData.GOODS).map(g => {
        const isOrigin = g.origins.includes(cityId);
        const price = this.game.trade.getBuyPrice(cityId, g.id);
        const color = isOrigin ? '#32cd32' : '#ffd700';
        const label = isOrigin ? ' (产地)' : '';
        return `<div style="color:${color}">${g.icon} ${g.name}${label}: ${price.toFixed(1)}金</div>`;
      }).join('');
      
      let statusHtml = '';
      if (inWar) statusHtml += '<div style="color:#ff4500">⚠️ 战乱区域 - 风险上升</div>';
      if (terrain?.deserts?.length) statusHtml += '<div style="color:#d4a574">🏜️ 沙漠边缘 - 水消耗高</div>';
      if (terrain?.oasis) statusHtml += '<div style="color:#32cd32">🌴 绿洲城市 - 水补给</div>';
      
      info.innerHTML = `
        <h4>🏙️ ${c.name}</h4>
        <p>区域: ${regionNames[c.region] || c.region}</p>
        <p>繁荣度: ${pros.toFixed(0)}/100</p>
        <div class="prosperity-bar"><div class="prosperity-fill" style="width:${pros}%"></div></div>
        ${statusHtml}
        <hr><p><strong>市场价格:</strong></p>${goodsHtml}
      `;
    }

    updatePreview() {
      const origin = document.getElementById('originCity').value;
      const dest = document.getElementById('destCity').value;
      const goodsId = document.getElementById('tradeGoods').value;
      const qty = parseInt(document.getElementById('quantity').value, 10);
      const btn = document.getElementById('sendCaravanBtn');

      if (!this.game.state.player.dynasty || !origin || !dest || !goodsId || origin === dest) {
        document.getElementById('buyPrice').textContent = '--';
        document.getElementById('sellPrice').textContent = '--';
        document.getElementById('estProfit').textContent = '--';
        document.getElementById('riskLevel').textContent = '--';
        document.getElementById('waterCost').textContent = '--';
        btn.disabled = true;
        return;
      }

      const calc = this.game.calculateProfit(origin, dest, goodsId, qty);
      const risk = this.game.calculateRisk(origin, dest);

      document.getElementById('buyPrice').textContent = `${calc.buyPrice.toFixed(1)}金`;
      document.getElementById('sellPrice').textContent = `${calc.sellPrice.toFixed(1)}金`;
      document.getElementById('waterCost').textContent = `${calc.waterCost.toFixed(1)}金`;
      
      const profitEl = document.getElementById('estProfit');
      profitEl.textContent = `${calc.profit.toFixed(1)}金`;
      profitEl.style.color = calc.profit >= 0 ? '#32cd32' : '#ff4500';
      
      const riskEl = document.getElementById('riskLevel');
      riskEl.textContent = this.riskText(risk);
      riskEl.style.color = this.riskColor(risk);
      
      btn.disabled = calc.cost > this.game.state.player.gold;
    }

    riskText(r) {
      if (r < 0.15) return '低风险';
      if (r < 0.25) return '中低风险';
      if (r < 0.35) return '中等风险';
      if (r < 0.45) return '高风险';
      return '极高风险';
    }

    riskColor(r) {
      if (r < 0.15) return '#32cd32';
      if (r < 0.25) return '#9acd32';
      if (r < 0.35) return '#ffd700';
      if (r < 0.45) return '#ff8c00';
      return '#ff4500';
    }

    sendCaravan() {
      const origin = document.getElementById('originCity').value;
      const dest = document.getElementById('destCity').value;
      const goodsId = document.getElementById('tradeGoods').value;
      const qty = parseInt(document.getElementById('quantity').value, 10);
      
      const calc = this.game.calculateProfit(origin, dest, goodsId, qty);
      
      if (calc.cost > this.game.state.player.gold) {
        this.addLog('金币不足，无法派出商队！', 'danger');
        return;
      }
      
      this.game.state.player.gold -= calc.cost;
      const caravan = this.game.sendCaravan(origin, dest, goodsId, qty);
      
      const waterInfo = calc.waterCost > 0 ? `，水消耗: ${calc.waterCost.toFixed(1)}金` : '';
      this.addLog(`🚀 商队从${SilkRoadData.CITIES[origin].name}出发，携带${qty}单位${SilkRoadData.GOODS[goodsId].name}前往${SilkRoadData.CITIES[dest].name}${waterInfo}`, 'info');
      
      const warMod = this.game.political.getRiskModifier(origin, dest);
      if (warMod > 1) {
        this.addLog('⚠️ 警告: 路线途经战乱区域，风险大幅上升！', 'danger');
      }
      
      this.updateUI();
      this.updatePreview();
      this.game.persistence.saveSnapshot();
    }

    nextTurn() {
      this.game.nextTurn();
      this.addLog(`⏭️ 第 ${this.game.state.meta.turn} 回合开始，市场价格已更新`, 'info');
      this.updateUI();
      this.updatePreview();
      if (this.selectedCity) this.showCityInfo(this.selectedCity);
      this.game.persistence.saveSnapshot();
      this.game.persistence.saveState();
    }

    onTradeComplete(data) {
      const { caravan, profit } = data;
      const logType = profit >= 0 ? 'success' : 'danger';
      const icon = profit >= 0 ? '📦' : '💔';
      this.addLog(`${icon} 商队抵达${SilkRoadData.CITIES[caravan.dest].name}！${SilkRoadData.GOODS[caravan.goods].name} x${caravan.quantity}，利润: ${profit.toFixed(1)}金`, logType);
      this.updateUI();
      this.updatePreview();
      this.game.persistence.saveState();
    }

    onCaravanCreated(data) {
    }

    onEventStarted(data) {
      const { event } = data;
      this.showEventModal(event.name, event.description);
      this.addLog(`⚔️ 【事件】${event.name} - 受影响城市: ${event.effects.affectedCities.map(c => SilkRoadData.CITIES[c]?.name || c).join(', ')}`, 'danger');
    }

    onEventEnded(data) {
      const { event } = data;
      this.addLog(`📜 ${event.name} 已结束，商路恢复正常。`, 'info');
    }

    showEventModal(title, desc) {
      document.getElementById('eventTitle').textContent = `⚔️ ${title}`;
      document.getElementById('eventDesc').textContent = desc;
      document.getElementById('eventModal').classList.remove('hidden');
    }

    closeEventModal() {
      document.getElementById('eventModal').classList.add('hidden');
    }

    addLog(msg, type) {
      const log = document.getElementById('tradeLog');
      const entry = document.createElement('div');
      entry.className = `log-entry ${type || 'info'}`;
      const t = new Date().toLocaleTimeString();
      entry.innerHTML = `<strong>[${t}]</strong> ${msg}`;
      log.insertBefore(entry, log.firstChild);
      while (log.children.length > 30) log.removeChild(log.lastChild);
    }

    async loadStats() {
      const stats = await this.game.persistence.getTradeStats();
      const panel = document.getElementById('statsPanel');
      if (!stats || stats.length === 0) {
        panel.innerHTML = '<p style="color:#808080">暂无交易记录</p>';
        return;
      }
      panel.innerHTML = stats.map(s => `
        <div class="stat-row"><span>${s.dynasty} - ${s.goods}</span><span>利润: ${s.total_profit.toFixed(1)}</span></div>
      `).join('');
    }

    async showTradeFlow() {
      const flows = await this.game.persistence.getTradeFlow();
      const panel = document.getElementById('statsPanel');
      if (!flows || flows.length === 0) {
        panel.innerHTML = '<p style="color:#808080">暂无交易流向数据</p>';
        return;
      }
      panel.innerHTML = '<p style="color:#ffd700;margin-bottom:5px">📊 商品流向分析</p>' + flows.slice(0, 8).map(f => `
        <div class="stat-row"><span>${f.origin}→${f.destination}<br><small>${f.goods}</small></span><span>x${f.total_quantity}</span></div>
      `).join('');
    }

    async showRiskAnalysis() {
      const data = await this.game.persistence.getRiskAnalysis();
      const panel = document.getElementById('statsPanel');
      if (!data || data.length === 0) {
        panel.innerHTML = '<p style="color:#808080">暂无风险分析数据</p>';
        return;
      }
      panel.innerHTML = '<p style="color:#ffd700;margin-bottom:5px">⚔️ 战乱风险分析</p>' + data.slice(0, 6).map(d => `
        <div class="stat-row"><span>${d.event_name}</span><span>风险x${d.risk_multiplier}</span></div>
      `).join('');
    }

    async newGame() {
      if (!confirm('确定要开始新游戏吗？所有数据将被清除。')) return;
      await this.game.persistence.clearAll();
      this.game.dispose();
      location.reload();
    }

    updateUI() {
      const dynasty = this.game.state.player.dynasty;
      document.getElementById('currentDynasty').textContent = dynasty ? dynasty.name : '未选择';
      document.getElementById('gold').textContent = this.game.state.player.gold.toFixed(1);
      document.getElementById('reputation').textContent = this.game.state.player.reputation.toFixed(1);
      document.getElementById('turn').textContent = this.game.state.meta.turn;
      
      const wars = this.game.events.getActiveWars();
      const warInfo = document.getElementById('warInfo');
      if (wars.length) {
        warInfo.innerHTML = `⚠️ ${wars[0].name} - 风险x${wars[0].effects.riskMultiplier}`;
        warInfo.style.color = '#ff4500';
      } else {
        warInfo.innerHTML = '';
      }
    }

    loop() {
      this.draw();
      requestAnimationFrame(() => this.loop());
    }

    draw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      this.drawLand();
      if (this.showHeatmap) this.drawProsperityHeatmap();
      this.drawDesertZones();
      this.drawRoutes();
      this.drawCaravanTrails();
      this.drawCities();
      this.drawCaravans();
      this.drawWarZones();
      this.updateAndDrawParticles();
    }

    drawDesertZones() {
      SilkRoadData.TERRAIN_ZONES.deserts.forEach(z => {
        const grad = ctx.createLinearGradient(this.sx(z.bounds.x1), this.sy(z.bounds.y1), this.sx(z.bounds.x2), this.sy(z.bounds.y2));
        grad.addColorStop(0, 'rgba(194, 178, 128, 0.35)');
        grad.addColorStop(0.5, 'rgba(210, 180, 140, 0.45)');
        grad.addColorStop(1, 'rgba(194, 178, 128, 0.35)');
        ctx.fillStyle = grad;
        ctx.fillRect(this.sx(z.bounds.x1), this.sy(z.bounds.y1), this.sx(z.bounds.x2 - z.bounds.x1), this.sy(z.bounds.y2 - z.bounds.y1));
      });
    }

    drawWarZones() {
      const wars = this.game.events.getActiveWars();
      wars.forEach(war => {
        war.effects.affectedCities.forEach(cityId => {
          const c = SilkRoadData.CITIES[cityId];
          if (!c) return;
          const r = 30 + Math.sin(Date.now() / 200) * 5;
          ctx.strokeStyle = 'rgba(255, 69, 0, 0.6)';
          ctx.lineWidth = 2 * canvas.width / MAP_W;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(this.sx(c.coordinates.x), this.sy(c.coordinates.y), r * canvas.width / MAP_W, 0, Math.PI * 2);
          ctx.stroke();
        });
      });
      ctx.setLineDash([]);
    }

    drawLand() {
      const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
      g.addColorStop(0, '#c8dbb0');
      g.addColorStop(0.3, '#e8d5a3');
      g.addColorStop(0.6, '#d4b896');
      g.addColorStop(1, '#b8956a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.fillStyle = 'rgba(135,206,235,0.5)';
      ctx.beginPath();
      ctx.moveTo(this.sx(0), this.sy(220));
      ctx.bezierCurveTo(this.sx(100), this.sy(200), this.sx(200), this.sy(230), this.sx(300), this.sy(260));
      ctx.bezierCurveTo(this.sx(350), this.sy(290), this.sx(400), this.sy(300), this.sx(400), this.sy(MAP_H));
      ctx.lineTo(this.sx(0), this.sy(MAP_H));
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(this.sx(470), this.sy(420));
      ctx.bezierCurveTo(this.sx(550), this.sy(410), this.sx(650), this.sy(430), this.sx(750), this.sy(420));
      ctx.lineTo(this.sx(MAP_W), this.sy(MAP_H));
      ctx.lineTo(this.sx(470), this.sy(MAP_H));
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(this.sx(0), this.sy(160));
      ctx.bezierCurveTo(this.sx(200), this.sy(150), this.sx(400), this.sy(140), this.sx(MAP_W), this.sy(130));
      ctx.lineTo(this.sx(MAP_W), this.sy(0));
      ctx.lineTo(this.sx(0), this.sy(0));
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(139,105,20,0.25)';
      ctx.beginPath();
      ctx.moveTo(this.sx(530), this.sy(210));
      ctx.bezierCurveTo(this.sx(460), this.sy(190), this.sx(380), this.sy(220), this.sx(340), this.sy(260));
      ctx.bezierCurveTo(this.sx(300), this.sy(300), this.sx(300), this.sy(360), this.sx(370), this.sy(380));
      ctx.bezierCurveTo(this.sx(440), this.sy(400), this.sx(540), this.sy(380), this.sx(580), this.sy(340));
      ctx.bezierCurveTo(this.sx(620), this.sy(300), this.sx(600), this.sy(240), this.sx(530), this.sy(210));
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(34,139,34,0.2)';
      ctx.beginPath();
      ctx.ellipse(this.sx(150), this.sy(340), this.sx(70), this.sy(40), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(this.sx(650), this.sy(370), this.sx(100), this.sy(50), 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = `${10 * canvas.width / MAP_W}px Arial`;
      ctx.fillStyle = 'rgba(101,67,33,0.4)';
      ctx.fillText('地中海', this.sx(180), this.sy(350));
      ctx.fillText('印度洋', this.sx(460), this.sy(470));
      ctx.fillText('天山山脉', this.sx(520), this.sy(220));
      ctx.fillText('塔克拉玛干沙漠', this.sx(530), this.sy(195));
      ctx.fillText('欧洲', this.sx(100), this.sy(240));
      ctx.fillText('亚洲', this.sx(530), this.sy(290));
    }

    drawRoutes() {
      SilkRoadData.TRADE_ROUTES.forEach(route => {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(139,90,43,0.4)';
        ctx.lineWidth = 2 * canvas.width / MAP_W;
        ctx.setLineDash([6, 3]);
        route.cities.forEach((cityId, i) => {
          const c = SilkRoadData.CITIES[cityId];
          if (i === 0) ctx.moveTo(this.sx(c.coordinates.x), this.sy(c.coordinates.y));
          else {
            const p = SilkRoadData.CITIES[route.cities[i - 1]];
            ctx.lineTo(this.sx(c.coordinates.x), this.sy(c.coordinates.y));
          }
        });
        ctx.stroke();
      });
      ctx.setLineDash([]);
    }

    drawCities() {
      const originVal = document.getElementById('originCity').value;
      const destVal = document.getElementById('destCity').value;

      Object.values(SilkRoadData.CITIES).forEach(c => {
        const cityState = this.game.state.world.cities[c.id] || { prosperity: c.baseProsperity };
        const pros = cityState.prosperity;
        const isO = originVal === c.id;
        const isD = destVal === c.id;
        const isSel = this.selectedCity === c.id;
        const inWar = this.game.events.hasActiveWar(c.id);
        const sz = 5 + pros / 25;
        const s = canvas.width / MAP_W;

        const glow = ctx.createRadialGradient(
          this.sx(c.coordinates.x),
          this.sy(c.coordinates.y),
          0,
          this.sx(c.coordinates.x),
          this.sy(c.coordinates.y),
          sz * 2.5 * s
        );
        glow.addColorStop(0, inWar ? 'rgba(255,69,0,0.35)' : 'rgba(255,215,0,0.25)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(this.sx(c.coordinates.x), this.sy(c.coordinates.y), sz * 2.5 * s, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isO ? '#32cd32' : isD ? '#ff4500' : inWar ? '#ff6347' :
          pros > 70 ? '#ffd700' : pros > 50 ? '#d4a574' : '#a08060';
        ctx.beginPath();
        ctx.arc(this.sx(c.coordinates.x), this.sy(c.coordinates.y), sz * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isSel ? '#ffd700' : '#4a2c17';
        ctx.lineWidth = isSel ? 2.5 * s : 1.5 * s;
        ctx.stroke();

        ctx.font = `${10 * s}px Microsoft YaHei`;
        ctx.fillStyle = '#2d1810';
        ctx.textAlign = 'center';
        ctx.fillText(c.name, this.sx(c.coordinates.x), this.sy(c.coordinates.y) - (sz + 5) * s);
      });
    }

    drawCaravans() {
      const caravans = this.game.trade.caravanManager.getActiveCaravans();
      const s = canvas.width / MAP_W;
      caravans.forEach(caravan => {
        const x = caravan.position.x;
        const y = caravan.position.y;

        const sh = ctx.createRadialGradient(
          this.sx(x),
          this.sy(y),
          0,
          this.sx(x),
          this.sy(y),
          16 * s
        );
        sh.addColorStop(0, 'rgba(255,215,0,0.5)');
        sh.addColorStop(1, 'rgba(255,215,0,0)');
        ctx.fillStyle = sh;
        ctx.beginPath();
        ctx.arc(this.sx(x), this.sy(y), 16 * s, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#8b4513';
        ctx.beginPath();
        ctx.ellipse(this.sx(x), this.sy(y), 7 * s, 4 * s, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#654321';
        ctx.fillRect(this.sx(x) - 5 * s, this.sy(y) - 7 * s, 10 * s, 5 * s);
        ctx.fillStyle = '#d4a574';
        ctx.beginPath();
        ctx.moveTo(this.sx(x) - 5 * s, this.sy(y) - 7 * s);
        ctx.lineTo(this.sx(x), this.sy(y) - 13 * s);
        ctx.lineTo(this.sx(x) + 5 * s, this.sy(y) - 7 * s);
        ctx.closePath();
        ctx.fill();

        ctx.font = `${9 * s}px Microsoft YaHei`;
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2 * s;
        const label = `${SilkRoadData.GOODS[caravan.goods].name} x${caravan.quantity}`;
        ctx.strokeText(label, this.sx(x), this.sy(y) + 18 * s);
        ctx.fillText(label, this.sx(x), this.sy(y) + 18 * s);
      });
    }

    drawProsperityHeatmap() {
      const s = canvas.width / MAP_W;
      Object.values(SilkRoadData.CITIES).forEach(c => {
        const cityState = this.game.state.world.cities[c.id] || { prosperity: c.baseProsperity };
        const pros = cityState.prosperity;
        const radius = (40 + pros * 0.8) * s;
        const alpha = (pros / 100) * 0.4;

        const grad = ctx.createRadialGradient(
          this.sx(c.coordinates.x),
          this.sy(c.coordinates.y),
          0,
          this.sx(c.coordinates.x),
          this.sy(c.coordinates.y),
          radius
        );

        if (pros > 70) {
          grad.addColorStop(0, `rgba(255, 215, 0, ${alpha})`);
          grad.addColorStop(0.5, `rgba(255, 165, 0, ${alpha * 0.5})`);
          grad.addColorStop(1, 'rgba(255, 165, 0, 0)');
        } else if (pros > 50) {
          grad.addColorStop(0, `rgba(255, 200, 100, ${alpha})`);
          grad.addColorStop(0.5, `rgba(210, 180, 140, ${alpha * 0.5})`);
          grad.addColorStop(1, 'rgba(210, 180, 140, 0)');
        } else {
          grad.addColorStop(0, `rgba(160, 128, 96, ${alpha})`);
          grad.addColorStop(0.5, `rgba(139, 90, 43, ${alpha * 0.5})`);
          grad.addColorStop(1, 'rgba(139, 90, 43, 0)');
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(this.sx(c.coordinates.x), this.sy(c.coordinates.y), radius, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    drawCaravanTrails() {
      const caravans = this.game.trade.caravanManager.getActiveCaravans();
      const s = canvas.width / MAP_W;

      caravans.forEach(caravan => {
        if (caravan.trail && caravan.trail.length > 1) {
          ctx.beginPath();
          ctx.strokeStyle = 'rgba(255, 215, 0, 0.4)';
          ctx.lineWidth = 2 * s;
          ctx.lineCap = 'round';

          caravan.trail.forEach((point, i) => {
            const alpha = i / caravan.trail.length;
            ctx.globalAlpha = alpha * 0.6;
            if (i === 0) {
              ctx.moveTo(this.sx(point.x), this.sy(point.y));
            } else {
              ctx.lineTo(this.sx(point.x), this.sy(point.y));
            }
          });
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      });
    }

    addParticle(x, y, type) {
      const s = canvas.width / MAP_W;
      for (let i = 0; i < 5; i++) {
        this.particles.push({
          x: x,
          y: y,
          vx: (Math.random() - 0.5) * 2 * s,
          vy: (Math.random() - 0.5) * 2 * s,
          life: 1,
          decay: 0.02 + Math.random() * 0.02,
          size: (2 + Math.random() * 3) * s,
          type: type
        });
      }
    }

    updateAndDrawParticles() {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;

        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }

        ctx.globalAlpha = p.life;
        if (p.type === 'gold') {
          ctx.fillStyle = '#ffd700';
        } else if (p.type === 'danger') {
          ctx.fillStyle = '#ff4500';
        } else {
          ctx.fillStyle = '#fff';
        }
        ctx.beginPath();
        ctx.arc(this.sx(p.x), this.sy(p.y), p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    sx(x) { return x * canvas.width / MAP_W; }
    sy(y) { return y * canvas.height / MAP_H; }
  }

  const ui = new GameUI();
  ui.init().catch(console.error);

})();
