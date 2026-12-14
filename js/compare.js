(function () {
  const PAGE_SIZE = 54; // 9x6
  const onlineItems = window.MC_ITEMS_ONLINE || [];
  const offlineItems = window.MC_ITEMS_OFFLINE || [];
  const spriteMeta = window.MC_SPRITE_META || null;

  const state = {
    syncSearch: true,
    online: { query: '', page: 1, filtered: onlineItems, loadedImgs: 0, errorImgs: 0 },
    offline: { query: '', page: 1, filtered: offlineItems }
  };

  const el = {
    globalSearch: document.getElementById('globalSearch'),
    syncSearchCheck: document.getElementById('syncSearchCheck'),

    onlineSearch: document.getElementById('onlineSearch'),
    onlineGrid: document.getElementById('onlineGrid'),
    onlineCount: document.getElementById('onlineCount'),
    onlineRenderMs: document.getElementById('onlineRenderMs'),
    onlineImgStatus: document.getElementById('onlineImgStatus'),
    onlinePageInfo: document.getElementById('onlinePageInfo'),
    onlinePrevBtn: document.getElementById('onlinePrevBtn'),
    onlineNextBtn: document.getElementById('onlineNextBtn'),

    offlineSearch: document.getElementById('offlineSearch'),
    offlineGrid: document.getElementById('offlineGrid'),
    offlineCount: document.getElementById('offlineCount'),
    offlineRenderMs: document.getElementById('offlineRenderMs'),
    offlineSpriteInfo: document.getElementById('offlineSpriteInfo'),
    offlinePageInfo: document.getElementById('offlinePageInfo'),
    offlinePrevBtn: document.getElementById('offlinePrevBtn'),
    offlineNextBtn: document.getElementById('offlineNextBtn'),

    inspectorCard: document.getElementById('inspectorCard'),
    inspectorSlot: document.getElementById('inspectorSlot'),
    inspectorName: document.getElementById('inspectorName'),
    inspectorMeta: document.getElementById('inspectorMeta')
  };

  function filterList(list, query) {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (it) =>
        it.name.toLowerCase().includes(q) ||
        it.enName.toLowerCase().includes(q) ||
        it.id.toLowerCase().includes(q)
    );
  }

  function selectInspector(item, mode) {
    el.inspectorCard.hidden = false;
    el.inspectorName.textContent = item.name;
    el.inspectorMeta.textContent = `${item.id} · ${item.enName} · 최대 스택 ${item.maxStack} · 출처: ${mode}`;
    el.inspectorSlot.innerHTML = '';

    if (mode === '온라인 CDN') {
      const img = document.createElement('img');
      img.src = item.iconUrl;
      img.alt = item.name;
      img.width = 32;
      img.height = 32;
      img.addEventListener('error', () => img.replaceWith(createFallbackIcon(item)), { once: true });
      el.inspectorSlot.appendChild(img);
    } else if (spriteMeta && item.sx >= 0) {
      el.inspectorSlot.appendChild(createSpriteIcon(item, 32));
    } else {
      el.inspectorSlot.textContent = item.name.slice(0, 2);
    }
  }

  function createSpriteIcon(item, displaySize = 32) {
    const span = document.createElement('span');
    span.className = 'sprite-icon';
    const posX = spriteMeta.cols > 1 ? (item.sx / (spriteMeta.cols - 1)) * 100 : 0;
    const posY = spriteMeta.rows > 1 ? (item.sy / (spriteMeta.rows - 1)) * 100 : 0;
    span.style.width = `${displaySize}px`;
    span.style.height = `${displaySize}px`;
    span.style.backgroundImage = `url(${spriteMeta.spritePath})`;
    span.style.backgroundSize = `${spriteMeta.cols * 100}% ${spriteMeta.rows * 100}%`;
    span.style.backgroundPosition = `${posX}% ${posY}%`;
    return span;
  }

  function createFallbackIcon(item) {
    const localItem = offlineItems.find((entry) => entry.id === item.id);
    if (spriteMeta && localItem && localItem.sx >= 0 && localItem.sy >= 0) {
      return createSpriteIcon(localItem, 32);
    }
    const fallback = document.createElement('span');
    fallback.className = 'cell-fallback';
    fallback.textContent = item.name.slice(0, 2);
    return fallback;
  }

  function renderOnline() {
    const t0 = performance.now();
    const st = state.online;
    st.filtered = filterList(onlineItems, st.query);

    const totalPages = Math.max(1, Math.ceil(st.filtered.length / PAGE_SIZE));
    st.page = Math.min(st.page, totalPages);
    const start = (st.page - 1) * PAGE_SIZE;
    const slice = st.filtered.slice(start, start + PAGE_SIZE);

    st.loadedImgs = 0;
    st.errorImgs = 0;
    el.onlineImgStatus.textContent = `0 / ${slice.length}`;

    el.onlineGrid.innerHTML = '';
    slice.forEach((item) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'mc-cell';
      cell.title = `${item.name} (${item.id})`;

      const img = document.createElement('img');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.width = 32;
      img.height = 32;
      img.alt = item.name;
      img.src = item.iconUrl;
      img.addEventListener('load', () => {
        st.loadedImgs++;
        el.onlineImgStatus.textContent = `${st.loadedImgs} 완료${st.errorImgs ? ` / ${st.errorImgs} 실패` : ''}`;
      });
      img.addEventListener('error', () => {
        st.errorImgs++;
        img.replaceWith(createFallbackIcon(item));
        el.onlineImgStatus.textContent = `${st.loadedImgs} 완료 / ${st.errorImgs} 실패`;
      });

      cell.appendChild(img);
      cell.addEventListener('click', () => selectInspector(item, '온라인 CDN'));
      el.onlineGrid.appendChild(cell);
    });

    const elapsed = (performance.now() - t0).toFixed(2);
    el.onlineCount.textContent = `${st.filtered.length}개`;
    el.onlineRenderMs.textContent = `${elapsed}ms`;
    el.onlinePageInfo.textContent = `${st.page} / ${totalPages}`;
    el.onlinePrevBtn.disabled = st.page <= 1;
    el.onlineNextBtn.disabled = st.page >= totalPages;
  }

  function renderOffline() {
    const t0 = performance.now();
    const st = state.offline;
    st.filtered = filterList(offlineItems, st.query);

    const totalPages = Math.max(1, Math.ceil(st.filtered.length / PAGE_SIZE));
    st.page = Math.min(st.page, totalPages);
    const start = (st.page - 1) * PAGE_SIZE;
    const slice = st.filtered.slice(start, start + PAGE_SIZE);

    el.offlineGrid.innerHTML = '';
    slice.forEach((item) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'mc-cell';
      cell.title = `${item.name} (${item.id})`;

      if (spriteMeta && item.sx >= 0) {
        cell.appendChild(createSpriteIcon(item, 32));
      } else {
        const fb = document.createElement('span');
        fb.className = 'cell-fallback';
        fb.textContent = item.name.slice(0, 2);
        cell.appendChild(fb);
      }

      cell.addEventListener('click', () => selectInspector(item, '오프라인 스프라이트'));
      el.offlineGrid.appendChild(cell);
    });

    const elapsed = (performance.now() - t0).toFixed(2);
    el.offlineCount.textContent = `${st.filtered.length}개`;
    el.offlineRenderMs.textContent = `${elapsed}ms`;
    el.offlineSpriteInfo.textContent = spriteMeta
      ? `1장 (${spriteMeta.matchedTextures}개 원본${spriteMeta.fallbackTextures ? ` · ${spriteMeta.fallbackTextures}개 대체` : ''})`
      : '미생성';
    el.offlinePageInfo.textContent = `${st.page} / ${totalPages}`;
    el.offlinePrevBtn.disabled = st.page <= 1;
    el.offlineNextBtn.disabled = st.page >= totalPages;
  }

  function bindEvents() {
    el.syncSearchCheck.addEventListener('change', (e) => {
      state.syncSearch = e.target.checked;
    });

    el.globalSearch.addEventListener('input', (e) => {
      const val = e.target.value;
      state.online.query = val;
      state.online.page = 1;
      el.onlineSearch.value = val;

      state.offline.query = val;
      state.offline.page = 1;
      el.offlineSearch.value = val;

      renderOnline();
      renderOffline();
    });

    el.onlineSearch.addEventListener('input', (e) => {
      state.online.query = e.target.value;
      state.online.page = 1;
      if (state.syncSearch) {
        state.offline.query = e.target.value;
        state.offline.page = 1;
        el.offlineSearch.value = e.target.value;
        renderOffline();
      }
      renderOnline();
    });

    el.offlineSearch.addEventListener('input', (e) => {
      state.offline.query = e.target.value;
      state.offline.page = 1;
      if (state.syncSearch) {
        state.online.query = e.target.value;
        state.online.page = 1;
        el.onlineSearch.value = e.target.value;
        renderOnline();
      }
      renderOffline();
    });

    el.onlinePrevBtn.addEventListener('click', () => {
      state.online.page--;
      renderOnline();
    });
    el.onlineNextBtn.addEventListener('click', () => {
      state.online.page++;
      renderOnline();
    });

    el.offlinePrevBtn.addEventListener('click', () => {
      state.offline.page--;
      renderOffline();
    });
    el.offlineNextBtn.addEventListener('click', () => {
      state.offline.page++;
      renderOffline();
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    renderOnline();
    renderOffline();
  });
})();
