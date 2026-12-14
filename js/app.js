(function () {
  const Api = window.ChristmasApi;
  const LEGACY_MC_ITEMS = window.MC_ITEMS || [];
  const MC_SPRITE_META = window.MC_SPRITE_META || null;
  const MC_GIFT_ICONS = window.MC_GIFT_ICONS || {};
  const CHEST_CAPACITY = 27; // 3 rows x 9 cols
  const MC_ITEMS_PAGE_SIZE = 54;

  function getItemCategory(item) {
    const id = item.id.split(':').pop();
    if (/(^|_)(sword|pickaxe|axe|shovel|hoe|helmet|chestplate|leggings|boots|bow|crossbow|trident|mace|shield|fishing_rod|shears|flint_and_steel|brush|spyglass)(_|$)/.test(id)) return '무기/도구';
    if (/(apple|bread|beef|chicken|cod|salmon|porkchop|mutton|rabbit|potato|carrot|beetroot|cookie|cake|pie|stew|soup|melon_slice|berries|chorus_fruit|dried_kelp|honey_bottle|rotten_flesh|spider_eye|pufferfish|tropical_fish)/.test(id)) return '음식';
    if (/(ore|ingot|nugget|diamond|emerald|lapis|redstone|coal|quartz|amethyst|copper|raw_|netherite|ancient_debris)/.test(id)) return '광물';
    if (/(enchanted|spawn_egg|potion|book|ender_pearl|ender_eye|nether_star|totem|elytra|saddle|music_disc|firework|name_tag|lead|template)/.test(id)) return '특수';
    return '블록';
  }

  function getItemIconMarkup(item, size = 28) {
    if (MC_SPRITE_META && item.sx >= 0 && item.sy >= 0) {
      const bgWidth = MC_SPRITE_META.cols * 100;
      const bgHeight = MC_SPRITE_META.rows * 100;
      const posX = MC_SPRITE_META.cols > 1 ? (item.sx / (MC_SPRITE_META.cols - 1)) * 100 : 0;
      const posY = MC_SPRITE_META.rows > 1 ? (item.sy / (MC_SPRITE_META.rows - 1)) * 100 : 0;
      return `<span class="mc-sprite-item" aria-hidden="true" style="width:${size}px;height:${size}px;background-image:url('${MC_SPRITE_META.spritePath}');background-size:${bgWidth}% ${bgHeight}%;background-position:${posX}% ${posY}%"></span>`;
    }
    const legacyItem = LEGACY_MC_ITEMS.find((entry) => entry.id === item.id);
    return legacyItem?.svg || '<span class="mc-item-placeholder" aria-hidden="true">?</span>';
  }

  const MC_ITEMS = window.MC_ITEMS_OFFLINE?.length
    ? window.MC_ITEMS_OFFLINE.map((item) => ({ ...item, category: getItemCategory(item), svg: getItemIconMarkup(item) }))
    : LEGACY_MC_ITEMS;

  function getGiftTypeIconMarkup(kind, size = 28) {
    const itemIdMap = {
      book: 'minecraft:writable_book',
      painting: 'minecraft:painting',
      disc: 'minecraft:music_disc_chirp',
      item: 'minecraft:chest'
    };
    const targetId = itemIdMap[kind];
    const mcItem = targetId ? MC_ITEMS.find((entry) => entry.id === targetId) : null;
    if (mcItem && MC_SPRITE_META && mcItem.sx >= 0 && mcItem.sy >= 0) {
      return getItemIconMarkup(mcItem, size);
    }
    return MC_GIFT_ICONS[kind] || '';
  }

  const state = {
    currentUser: null,
    users: [],
    sentGifts: [],
    receivedGifts: [],
    selectedRecipient: null,
    isEditingExisting: false,

    // 다중 선물 데이터
    messages: [],
    editingMessageId: null,
    selectedItems: new Map(),
    images: [],
    audios: [],
    selectedSlotIndex: null,

    // 순차적 선물 열기 & 상자 보기 상태
    activeInboxGift: null,
    revealDeck: [],
    revealIndex: 0,

    mcCategory: '전체',
    mcSearch: '',
    mcPage: 1,
    mediaRecorder: null,
    audioChunks: [],
    isRecording: false,
    activeAudioEl: null
  };

  const el = {
    loginOverlay: document.getElementById('loginOverlay'),
    loginForm: document.getElementById('loginForm'),
    loginUsername: document.getElementById('loginUsername'),
    loginPassword: document.getElementById('loginPassword'),
    loginError: document.getElementById('loginError'),
    loginSubmitBtn: document.getElementById('loginSubmitBtn'),
    appShell: document.getElementById('appShell'),
    currentUserName: document.getElementById('currentUserName'),
    logoutBtn: document.getElementById('logoutBtn'),
    openSendModalBtn: document.getElementById('openSendModalBtn'),
    fetchReceivedBtn: document.getElementById('fetchReceivedBtn'),
    receivedBadge: document.getElementById('receivedBadge'),
    treeGiftBoxes: document.getElementById('treeGiftBoxes'),

    // Floating Send Gift Modal
    sendGiftModal: document.getElementById('sendGiftModal'),
    closeSendModalBtn: document.getElementById('closeSendModalBtn'),
    userSelectPane: document.getElementById('userSelectPane'),
    chestComposePane: document.getElementById('chestComposePane'),
    usersGrid: document.getElementById('usersGrid'),
    targetName: document.getElementById('targetName'),
    editModeBadge: document.getElementById('editModeBadge'),
    changeUserBtn: document.getElementById('changeUserBtn'),

    // Chest + Button & Menu
    chestAddFab: document.getElementById('chestAddFab'),
    chestAddMenu: document.getElementById('chestAddMenu'),
    btnIconBook: document.getElementById('btnIconBook'),
    btnIconItem: document.getElementById('btnIconItem'),
    btnIconPainting: document.getElementById('btnIconPainting'),
    btnIconDisc: document.getElementById('btnIconDisc'),

    // Selected Slot Action Bar (클릭 후 지우기)
    selectedSlotBar: document.getElementById('selectedSlotBar'),
    selectedSlotIcon: document.getElementById('selectedSlotIcon'),
    selectedSlotTitle: document.getElementById('selectedSlotTitle'),
    selectedSlotPreview: document.getElementById('selectedSlotPreview'),
    editSelectedSlotBtn: document.getElementById('editSelectedSlotBtn'),
    deleteSelectedSlotBtn: document.getElementById('deleteSelectedSlotBtn'),

    // Editors
    editorCard: document.getElementById('editorCard'),
    editorCardTitle: document.getElementById('editorCardTitle'),
    closeEditorCardBtn: document.getElementById('closeEditorCardBtn'),
    editorMessage: document.getElementById('editorMessage'),
    editorItems: document.getElementById('editorItems'),
    editorImage: document.getElementById('editorImage'),
    editorAudio: document.getElementById('editorAudio'),
    sendImagePreviewList: document.getElementById('sendImagePreviewList'),
    sendAudioPreviewList: document.getElementById('sendAudioPreviewList'),
    giftMessageInput: document.getElementById('giftMessageInput'),
    addMessageBtn: document.getElementById('addMessageBtn'),
    cancelEditMsgBtn: document.getElementById('cancelEditMsgBtn'),
    mcSearchInput: document.getElementById('mcSearchInput'),
    mcCategoryTabs: document.getElementById('mcCategoryTabs'),
    mcInventoryGrid: document.getElementById('mcInventoryGrid'),
    mcInventoryPageInfo: document.getElementById('mcInventoryPageInfo'),
    mcInventoryPrevBtn: document.getElementById('mcInventoryPrevBtn'),
    mcInventoryNextBtn: document.getElementById('mcInventoryNextBtn'),
    giftPhotoInput: document.getElementById('giftPhotoInput'),
    giftAudioInput: document.getElementById('giftAudioInput'),
    recordAudioBtn: document.getElementById('recordAudioBtn'),
    recordAudioLabel: document.getElementById('recordAudioLabel'),

    // Send Chest UI
    mcChestGrid: document.getElementById('mcChestGrid'),
    giftFormError: document.getElementById('giftFormError'),
    clearChestBtn: document.getElementById('clearChestBtn'),
    sendGiftBtn: document.getElementById('sendGiftBtn'),
    sendGiftBtnLabel: document.getElementById('sendGiftBtnLabel'),

    // Inbox Modal (4*n users -> 3x9 Chest)
    inboxModal: document.getElementById('inboxModal'),
    inboxTitle: document.getElementById('inboxTitle'),
    inboxBackBtn: document.getElementById('inboxBackBtn'),
    closeInboxBtn: document.getElementById('closeInboxBtn'),
    inboxUsersView: document.getElementById('inboxUsersView'),
    inboxUsersGrid: document.getElementById('inboxUsersGrid'),
    inboxChestView: document.getElementById('inboxChestView'),
    inboxChestTitle: document.getElementById('inboxChestTitle'),
    inboxChestGrid: document.getElementById('inboxChestGrid'),
    replayRevealBtn: document.getElementById('replayRevealBtn'),

    // Drag Sequential Card Reveal Popup
    giftRevealOverlay: document.getElementById('giftRevealOverlay'),
    revealSenderTitle: document.getElementById('revealSenderTitle'),
    revealProgress: document.getElementById('revealProgress'),
    closeRevealBtn: document.getElementById('closeRevealBtn'),
    revealCardStage: document.getElementById('revealCardStage'),
    revealDots: document.getElementById('revealDots'),

    lightboxModal: document.getElementById('lightboxModal'),
    lightboxImg: document.getElementById('lightboxImg'),
    closeLightboxBtn: document.getElementById('closeLightboxBtn'),
    toastContainer: document.getElementById('toastContainer')
  };

  function uid(prefix = 'id') {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  }

  function showToast(text) {
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = text;
    el.toastContainer.appendChild(node);
    setTimeout(() => node.remove(), 2800);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatDuration(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  }

  // ==================== Warm Subtle Snow Canvas ====================
  function initSnow() {
    const canvas = document.getElementById('snowCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const flakes = Array.from({ length: 55 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.5 + Math.random() * 2.5,
      vy: 0.35 + Math.random() * 0.85,
      vx: (Math.random() - 0.5) * 0.4,
      alpha: 0.45 + Math.random() * 0.45
    }));

    window.addEventListener('resize', () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    function tick() {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx;
        if (f.y > height + 5) {
          f.y = -5;
          f.x = Math.random() * width;
        }
        if (f.x > width + 5) f.x = -5;
        if (f.x < -5) f.x = width + 5;

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        ctx.fill();
      }
      requestAnimationFrame(tick);
    }
    tick();
  }

  // ==================== Auth Flow ====================
  async function enterApp(user) {
    state.currentUser = user;
    el.loginOverlay.hidden = true;
    el.appShell.hidden = false;
    el.currentUserName.textContent = user.displayName;

    renderGiftButtonIcons();
    await Promise.all([loadSendModalData(), refreshUnreadBadge()]);
    renderMcInventory();
    renderSendChest();
  }

  function showLoginScreen() {
    state.currentUser = null;
    state.selectedRecipient = null;
    state.sentGifts = [];
    el.sendGiftModal.hidden = true;
    el.inboxModal.hidden = true;
    el.giftRevealOverlay.hidden = true;
    el.appShell.hidden = true;
    el.loginOverlay.hidden = false;
    el.loginPassword.value = '';
    el.loginError.hidden = true;
  }

  async function handleLoginSubmit(e) {
    e.preventDefault();
    el.loginError.hidden = true;
    el.loginSubmitBtn.disabled = true;

    try {
      const user = await Api.login(el.loginUsername.value, el.loginPassword.value);
      await enterApp(user);
    } catch (err) {
      el.loginError.textContent = err.message || '로그인 중 오류가 발생했습니다.';
      el.loginError.hidden = false;
    } finally {
      el.loginSubmitBtn.disabled = false;
    }
  }

  // ==================== Send Gift Modal ====================
  function renderGiftButtonIcons() {
    if (el.btnIconBook) el.btnIconBook.innerHTML = getGiftTypeIconMarkup('book', 22);
    if (el.btnIconItem) el.btnIconItem.innerHTML = getGiftTypeIconMarkup('item', 22);
    if (el.btnIconPainting) el.btnIconPainting.innerHTML = getGiftTypeIconMarkup('painting', 22);
    if (el.btnIconDisc) el.btnIconDisc.innerHTML = getGiftTypeIconMarkup('disc', 22);
  }

  async function loadSendModalData() {
    el.usersGrid.innerHTML = '';
    try {
      const [users, sentGifts] = await Promise.all([Api.getUsers(), Api.fetchSentGifts()]);
      state.users = users;
      state.sentGifts = sentGifts;
      renderUsersGrid();
    } catch (err) {
      el.usersGrid.innerHTML = `<div class="form-error">${escapeHtml(err.message)}</div>`;
    }
  }

  function getSentGiftFor(userId) {
    return state.sentGifts.find((g) => g.recipientId === userId) || null;
  }

  function renderUsersGrid() {
    el.usersGrid.innerHTML = '';
    state.users.forEach((user) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'user-card';
      if (state.selectedRecipient && state.selectedRecipient.id === user.id) {
        btn.classList.add('selected');
      }

      const isSelf = state.currentUser && state.currentUser.id === user.id;
      const sentGift = getSentGiftFor(user.id);

      btn.innerHTML = `
        <span class="user-card-name">
          ${escapeHtml(user.displayName)}
          ${isSelf ? '<span class="self-tag">나</span>' : ''}
        </span>
        <span class="user-action-tag ${sentGift ? 'sent' : ''}">
          ${sentGift ? '수정' : '선택'}
        </span>
      `;
      btn.addEventListener('click', () => selectRecipient(user));
      el.usersGrid.appendChild(btn);
    });
  }

  function showSendPane(pane) {
    const isUsers = pane === 'users';
    el.userSelectPane.hidden = !isUsers;
    el.chestComposePane.hidden = isUsers;
  }

  function selectRecipient(user) {
    state.selectedRecipient = user;
    const existingGift = getSentGiftFor(user.id);
    state.isEditingExisting = Boolean(existingGift);

    clearChestState();

    if (existingGift) {
      state.messages = (existingGift.messages || []).map((m) => ({ ...m }));
      (existingGift.items || []).forEach(({ itemId, count }) => {
        state.selectedItems.set(itemId, count);
      });
      state.images = (existingGift.images || []).map((img) => ({ ...img }));
      state.audios = (existingGift.audios || []).map((aud) => ({ ...aud }));
    }

    el.targetName.textContent = user.displayName;
    el.editModeBadge.hidden = !state.isEditingExisting;
    el.sendGiftBtnLabel.textContent = state.isEditingExisting ? '선물 수정' : '선물 전송';

    closeEditorCard();
    closeAddMenu();
    renderUsersGrid();
    renderMcInventory();
    renderSendChest();
    showSendPane('chest');
  }

  async function openSendModal() {
    el.sendGiftModal.hidden = false;
    el.giftFormError.hidden = true;
    closeAddMenu();
    closeEditorCard();
    await loadSendModalData();
    showSendPane('users');
  }

  // ==================== + Button & Editor Card ====================
  function toggleAddMenu() {
    const willOpen = el.chestAddMenu.hidden;
    el.chestAddMenu.hidden = !willOpen;
    el.chestAddFab.setAttribute('aria-expanded', String(willOpen));
  }

  function closeAddMenu() {
    el.chestAddMenu.hidden = true;
    el.chestAddFab.setAttribute('aria-expanded', 'false');
  }

  function openEditorCard(editorName) {
    closeAddMenu();
    el.editorCard.hidden = false;
    el.editorMessage.hidden = editorName !== 'message';
    el.editorItems.hidden = editorName !== 'items';
    el.editorImage.hidden = editorName !== 'image';
    el.editorAudio.hidden = editorName !== 'audio';

    const titles = {
      message: '메시지',
      items: '아이템',
      image: '이미지',
      audio: '오디오'
    };
    el.editorCardTitle.textContent = titles[editorName] || '';
  }

  function closeEditorCard() {
    el.editorCard.hidden = true;
    cancelEditingMessage();
  }

  // ==================== Chest Entries & Click-to-Delete ====================
  function getItemById(itemId) {
    return MC_ITEMS.find((item) => item.id === itemId);
  }

  function buildEntriesFromGiftData({ messages, itemsMapOrList, images, audios }) {
    const entries = [];

    (messages || []).forEach((msg, idx) => {
      entries.push({
        kind: 'message',
        label: msg.text.length > 24 ? `${msg.text.slice(0, 24)}...` : msg.text,
        svg: getGiftTypeIconMarkup('book', 28),
        qty: null,
        data: msg,
        seqIndex: idx
      });
    });

    const itemPairs =
      itemsMapOrList instanceof Map
        ? Array.from(itemsMapOrList.entries()).map(([itemId, count]) => ({ itemId, count }))
        : itemsMapOrList || [];

    itemPairs.forEach(({ itemId, count }, idx) => {
      const item = getItemById(itemId);
      if (!item) return;
      entries.push({
        kind: 'mc_item',
        itemId,
        label: `${item.name} × ${count}`,
        svg: item.svg,
        qty: count,
        data: { itemId, count },
        seqIndex: idx
      });
    });

    (images || []).forEach((img, idx) => {
      entries.push({
        kind: 'image',
        label: img.name || `이미지 ${idx + 1}`,
        svg: getGiftTypeIconMarkup('painting', 28),
        qty: null,
        data: img,
        seqIndex: idx
      });
    });

    (audios || []).forEach((aud, idx) => {
      entries.push({
        kind: 'audio',
        label: aud.name || `오디오 ${idx + 1}`,
        svg: getGiftTypeIconMarkup('disc', 28),
        qty: null,
        data: aud,
        seqIndex: idx
      });
    });

    return entries;
  }

  function getSendChestEntries() {
    return buildEntriesFromGiftData({
      messages: state.messages,
      itemsMapOrList: state.selectedItems,
      images: state.images,
      audios: state.audios
    });
  }

  function stopSendPreviewAudios() {
    el.sendGiftModal.querySelectorAll('audio').forEach((a) => a.pause());
  }

  function renderSendImagePreviews() {
    el.sendImagePreviewList.innerHTML = '';
    if (!state.images.length) {
      el.sendImagePreviewList.hidden = true;
      return;
    }
    el.sendImagePreviewList.hidden = false;

    state.images.forEach((img, idx) => {
      const card = document.createElement('div');
      card.className = 'send-photo-thumb';
      card.innerHTML = `
        <img src="${img.dataUrl}" alt="${escapeHtml(img.name || `이미지 ${idx + 1}`)}">
        <span class="send-photo-name">${escapeHtml(img.name || `이미지 ${idx + 1}`)}</span>
        <button type="button" class="send-photo-remove" aria-label="이미지 삭제">✕</button>
      `;
      card.querySelector('img').addEventListener('click', () => {
        el.lightboxImg.src = img.dataUrl;
        el.lightboxModal.hidden = false;
      });
      card.querySelector('.send-photo-remove').addEventListener('click', () => {
        state.images = state.images.filter((item) => item.id !== img.id);
        renderSendChest();
      });
      el.sendImagePreviewList.appendChild(card);
    });
  }

  function renderSendAudioPreviews() {
    stopSendPreviewAudios();
    el.sendAudioPreviewList.innerHTML = '';
    if (!state.audios.length) {
      el.sendAudioPreviewList.hidden = true;
      return;
    }
    el.sendAudioPreviewList.hidden = false;

    state.audios.forEach((aud, idx) => {
      const row = document.createElement('div');
      row.className = 'send-audio-item';
      row.innerHTML = `
        <div class="send-audio-head">
          <span class="send-audio-name">${escapeHtml(aud.name || `오디오 ${idx + 1}`)}</span>
          <button type="button" class="btn btn-danger-ghost btn-xs">삭제</button>
        </div>
        <audio controls src="${aud.dataUrl}"></audio>
      `;
      row.querySelector('button').addEventListener('click', () => {
        state.audios = state.audios.filter((item) => item.id !== aud.id);
        renderSendChest();
      });
      el.sendAudioPreviewList.appendChild(row);
    });
  }

  function renderSendChest() {
    const entries = getSendChestEntries();
    if (state.selectedSlotIndex !== null && state.selectedSlotIndex >= entries.length) {
      state.selectedSlotIndex = null;
    }

    renderChestSlots(el.mcChestGrid, entries, state.selectedSlotIndex, (slotIdx) => {
      state.selectedSlotIndex = state.selectedSlotIndex === slotIdx ? null : slotIdx;
      renderSendChest();
    });

    renderSelectedSlotBar(entries);
    renderSendImagePreviews();
    renderSendAudioPreviews();
  }

  function renderSelectedSlotBar(entries) {
    stopSendPreviewAudios();
    if (state.selectedSlotIndex === null || !entries[state.selectedSlotIndex]) {
      el.selectedSlotBar.hidden = true;
      el.selectedSlotPreview.hidden = true;
      el.selectedSlotPreview.innerHTML = '';
      return;
    }
    const entry = entries[state.selectedSlotIndex];
    el.selectedSlotBar.hidden = false;
    el.selectedSlotIcon.innerHTML = entry.svg;
    el.selectedSlotTitle.textContent = entry.label;
    el.editSelectedSlotBtn.hidden = entry.kind !== 'message';

    el.selectedSlotPreview.innerHTML = '';
    if (entry.kind === 'image') {
      el.selectedSlotPreview.hidden = false;
      const img = document.createElement('img');
      img.className = 'selected-slot-preview-img';
      img.src = entry.data.dataUrl;
      img.alt = entry.data.name || '이미지 미리보기';
      img.addEventListener('click', () => {
        el.lightboxImg.src = entry.data.dataUrl;
        el.lightboxModal.hidden = false;
      });
      el.selectedSlotPreview.appendChild(img);
    } else if (entry.kind === 'audio') {
      el.selectedSlotPreview.hidden = false;
      const audio = document.createElement('audio');
      audio.controls = true;
      audio.src = entry.data.dataUrl;
      el.selectedSlotPreview.appendChild(audio);
    } else if (entry.kind === 'message') {
      el.selectedSlotPreview.hidden = false;
      const p = document.createElement('p');
      p.className = 'selected-slot-preview-text';
      p.textContent = entry.data.text;
      el.selectedSlotPreview.appendChild(p);
    } else {
      el.selectedSlotPreview.hidden = true;
    }
  }

  function deleteSelectedSlot() {
    const entries = getSendChestEntries();
    if (state.selectedSlotIndex === null || !entries[state.selectedSlotIndex]) return;
    const entry = entries[state.selectedSlotIndex];

    if (entry.kind === 'message') {
      state.messages = state.messages.filter((m) => m.id !== entry.data.id);
      if (state.editingMessageId === entry.data.id) cancelEditingMessage();
    } else if (entry.kind === 'mc_item') {
      state.selectedItems.delete(entry.itemId);
      renderMcInventory();
    } else if (entry.kind === 'image') {
      state.images = state.images.filter((img) => img.id !== entry.data.id);
    } else if (entry.kind === 'audio') {
      state.audios = state.audios.filter((a) => a.id !== entry.data.id);
    }

    state.selectedSlotIndex = null;
    renderSendChest();
  }

  function editSelectedSlot() {
    const entries = getSendChestEntries();
    if (state.selectedSlotIndex === null || !entries[state.selectedSlotIndex]) return;
    const entry = entries[state.selectedSlotIndex];
    if (entry.kind === 'message') {
      startEditingMessage(entry.data.id);
    }
  }

  function renderChestSlots(gridEl, entries, selectedIndex, onSlotClick) {
    gridEl.innerHTML = '';
    for (let i = 0; i < CHEST_CAPACITY; i++) {
      const slot = document.createElement('div');
      slot.className = 'chest-slot';
      const entry = entries[i];

      if (entry) {
        slot.classList.add('filled');
        if (selectedIndex === i) slot.classList.add('selected');
        slot.innerHTML = `
          ${entry.svg}
          ${entry.qty ? `<span class="chest-slot-qty">${entry.qty}</span>` : ''}
        `;
        slot.addEventListener('click', () => {
          if (onSlotClick) onSlotClick(i, entry);
        });
      }

      gridEl.appendChild(slot);
    }
  }

  // --- Messages (Multiple Books) ---
  function addOrSaveMessage() {
    const text = el.giftMessageInput.value.trim();
    if (!text) {
      showToast('메시지를 입력해 주세요.');
      return;
    }

    if (state.editingMessageId) {
      const target = state.messages.find((m) => m.id === state.editingMessageId);
      if (target) target.text = text;
      cancelEditingMessage();
      renderSendChest();
      return;
    }

    if (getSendChestEntries().length >= CHEST_CAPACITY) {
      showToast('상자가 가득 찼습니다.');
      return;
    }

    state.messages.push({ id: uid('msg'), text });
    el.giftMessageInput.value = '';
    renderSendChest();
  }

  function startEditingMessage(msgId) {
    const target = state.messages.find((m) => m.id === msgId);
    if (!target) return;
    openEditorCard('message');
    state.editingMessageId = msgId;
    el.giftMessageInput.value = target.text;
    el.giftMessageInput.focus();
    el.addMessageBtn.textContent = '수정 저장';
    el.cancelEditMsgBtn.hidden = false;
  }

  function cancelEditingMessage() {
    state.editingMessageId = null;
    el.giftMessageInput.value = '';
    el.addMessageBtn.textContent = '담기';
    el.cancelEditMsgBtn.hidden = true;
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('파일을 읽을 수 없습니다.'));
      reader.readAsDataURL(file);
    });
  }

  async function toggleAudioRecording() {
    if (state.isRecording && state.mediaRecorder) {
      state.mediaRecorder.stop();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      showToast('음성 녹음을 지원하지 않습니다.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      state.audioChunks = [];
      const recorder = new MediaRecorder(stream);
      state.mediaRecorder = recorder;
      state.isRecording = true;

      el.recordAudioBtn.classList.add('recording');
      el.recordAudioLabel.textContent = '녹음 중지';

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) state.audioChunks.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        state.isRecording = false;
        el.recordAudioBtn.classList.remove('recording');
        el.recordAudioLabel.textContent = '음성 녹음';

        if (getSendChestEntries().length >= CHEST_CAPACITY) {
          showToast('상자가 가득 찼습니다.');
          return;
        }

        const blob = new Blob(state.audioChunks, { type: recorder.mimeType || 'audio/webm' });
        const dataUrl = await readFileAsDataUrl(blob);
        state.audios.push({
          id: uid('aud'),
          dataUrl,
          name: `음성메시지_${state.audios.length + 1}.webm`
        });
        renderSendChest();
      };

      recorder.start();
    } catch {
      showToast('마이크 권한이 필요합니다.');
    }
  }

  // ==================== Minecraft Item Inventory ====================
  function renderMcInventory() {
    const query = state.mcSearch.trim().toLowerCase();
    const filtered = MC_ITEMS.filter((item) => {
      const catOk = state.mcCategory === '전체' || item.category === state.mcCategory;
      const searchOk =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.enName.toLowerCase().includes(query) ||
        item.id.toLowerCase().includes(query);
      return catOk && searchOk;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / MC_ITEMS_PAGE_SIZE));
    state.mcPage = Math.min(state.mcPage, totalPages);
    const pageStart = (state.mcPage - 1) * MC_ITEMS_PAGE_SIZE;
    const visibleItems = filtered.slice(pageStart, pageStart + MC_ITEMS_PAGE_SIZE);

    el.mcInventoryGrid.innerHTML = '';
    visibleItems.forEach((item) => {
      const selectedQty = state.selectedItems.get(item.id) || 0;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mc-slot-btn' + (selectedQty > 0 ? ' active' : '');
      btn.innerHTML = `
        ${selectedQty > 0 ? `<span class="mc-slot-count">${selectedQty}</span>` : ''}
        ${item.svg}
        <span class="mc-slot-label">${escapeHtml(item.name)}</span>
      `;
      btn.addEventListener('click', () => {
        const cur = state.selectedItems.get(item.id) || 0;
        if (cur === 0 && getSendChestEntries().length >= CHEST_CAPACITY) {
          showToast('상자가 가득 찼습니다.');
          return;
        }
        if (cur >= item.maxStack) {
          showToast(`최대 ${item.maxStack}개까지 가능합니다.`);
          return;
        }
        state.selectedItems.set(item.id, cur + 1);
        renderMcInventory();
        renderSendChest();
      });
      el.mcInventoryGrid.appendChild(btn);
    });

    el.mcInventoryPageInfo.textContent = `${state.mcPage} / ${totalPages} · ${filtered.length}개`;
    el.mcInventoryPrevBtn.disabled = state.mcPage <= 1;
    el.mcInventoryNextBtn.disabled = state.mcPage >= totalPages;
  }

  // ==================== Clear & Send / Update Gift ====================
  function clearChestState() {
    cancelEditingMessage();
    state.messages = [];
    state.selectedItems.clear();
    state.images = [];
    state.audios = [];
    state.selectedSlotIndex = null;
    el.giftPhotoInput.value = '';
    el.giftAudioInput.value = '';
    el.giftFormError.hidden = true;
  }

  async function handleSendGift() {
    el.giftFormError.hidden = true;

    if (!state.selectedRecipient) {
      showSendPane('users');
      return;
    }

    const draftText = el.giftMessageInput.value.trim();
    if (draftText) {
      if (state.editingMessageId) {
        const target = state.messages.find((m) => m.id === state.editingMessageId);
        if (target) target.text = draftText;
        cancelEditingMessage();
      } else if (getSendChestEntries().length < CHEST_CAPACITY) {
        state.messages.push({ id: uid('msg'), text: draftText });
        el.giftMessageInput.value = '';
      }
    }

    const items = Array.from(state.selectedItems.entries()).map(([itemId, count]) => ({
      itemId,
      count
    }));

    if (
      state.messages.length === 0 &&
      items.length === 0 &&
      state.images.length === 0 &&
      state.audios.length === 0
    ) {
      el.giftFormError.textContent = '상자가 비어 있습니다.';
      el.giftFormError.hidden = false;
      return;
    }

    el.sendGiftBtn.disabled = true;
    try {
      const result = await Api.sendGift({
        recipientId: state.selectedRecipient.id,
        messages: state.messages,
        items,
        images: state.images,
        audios: state.audios
      });

      showToast(
        result._wasUpdated
          ? `${state.selectedRecipient.displayName}님 선물을 수정했습니다.`
          : `${state.selectedRecipient.displayName}님에게 선물을 보냈습니다.`
      );

      clearChestState();
      el.sendGiftModal.hidden = true;
      await Promise.all([loadSendModalData(), refreshUnreadBadge()]);
    } catch (err) {
      el.giftFormError.textContent = err.message || '전송에 실패했습니다.';
      el.giftFormError.hidden = false;
    } finally {
      el.sendGiftBtn.disabled = false;
    }
  }

  // ==================== Inbox: 4 * n Users -> Drag Sequential Reveal -> 3x9 Chest ====================
  async function refreshUnreadBadge() {
    try {
      const gifts = await Api.fetchReceivedGifts();
      state.receivedGifts = gifts;
      const unreadCount = gifts.filter((g) => !g.isRead).length;
      if (unreadCount > 0) {
        el.receivedBadge.textContent = unreadCount;
        el.receivedBadge.hidden = false;
      } else {
        el.receivedBadge.hidden = true;
      }
    } catch {
      el.receivedBadge.hidden = true;
    }
  }

  function stopActiveAudio() {
    if (state.activeAudioEl) {
      state.activeAudioEl.pause();
      state.activeAudioEl = null;
    }
  }

  async function openInboxModal() {
    stopActiveAudio();
    el.inboxModal.hidden = false;
    showInboxUsersView();
    el.inboxUsersGrid.innerHTML = '';

    try {
      state.receivedGifts = await Api.fetchReceivedGifts();
      renderInboxUsersGrid();
      await refreshUnreadBadge();
    } catch (err) {
      el.inboxUsersGrid.innerHTML = `<div class="form-error" style="grid-column: 1 / -1;">${escapeHtml(err.message)}</div>`;
    }
  }

  function showInboxUsersView() {
    stopActiveAudio();
    state.activeInboxGift = null;
    el.inboxUsersView.hidden = false;
    el.inboxChestView.hidden = true;
    el.inboxBackBtn.hidden = true;
    el.inboxTitle.textContent = '받은 선물';
  }

  function countGiftTotalItems(gift) {
    return (
      (gift.messages || []).length +
      (gift.items || []).length +
      (gift.images || []).length +
      (gift.audios || []).length
    );
  }

  function renderInboxUsersGrid() {
    el.inboxUsersGrid.innerHTML = '';
    if (!state.receivedGifts.length) {
      el.inboxUsersGrid.innerHTML =
        '<div class="inbox-empty" style="grid-column: 1 / -1;">도착한 선물이 없습니다.</div>';
      return;
    }

    state.receivedGifts.forEach((gift) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'inbox-user-tile' + (gift.isRead ? '' : ' unread');

      const total = countGiftTotalItems(gift);
      tile.innerHTML = `
        ${gift.isRead ? '' : '<span class="new-pill">NEW</span>'}
        <span class="inbox-tile-chest-icon" aria-hidden="true">${getGiftTypeIconMarkup('item', 36)}</span>
        <span class="inbox-tile-name">${escapeHtml(gift.senderName)}</span>
        <span class="inbox-tile-meta">${total}개</span>
      `;
      tile.addEventListener('click', () => handleOpenSenderGift(gift));
      el.inboxUsersGrid.appendChild(tile);
    });
  }

  function buildRevealDeck(gift) {
    const deck = [];
    (gift.messages || []).forEach((msg, idx) => {
      deck.push({ kind: 'message', index: idx, data: msg });
    });
    (gift.audios || []).forEach((aud, idx) => {
      deck.push({ kind: 'audio', index: idx, data: aud });
    });
    (gift.images || []).forEach((img, idx) => {
      deck.push({ kind: 'image', index: idx, data: img });
    });
    (gift.items || []).forEach((itemEntry, idx) => {
      deck.push({ kind: 'mc_item', index: idx, data: itemEntry });
    });
    return deck;
  }

  async function handleOpenSenderGift(gift) {
    state.activeInboxGift = gift;
    state.revealDeck = buildRevealDeck(gift);

    if (!gift.isRead) {
      gift.isRead = true;
      await Api.markGiftAsRead(gift.id);
      await refreshUnreadBadge();
      renderInboxUsersGrid();
    }

    showInboxChestView(gift);

    if (state.revealDeck.length > 0) {
      openRevealAt(0);
    }
  }

  function showInboxChestView(gift) {
    stopActiveAudio();
    el.inboxUsersView.hidden = true;
    el.inboxChestView.hidden = false;
    el.inboxBackBtn.hidden = false;
    el.inboxTitle.textContent = gift.senderName;
    el.inboxChestTitle.textContent = gift.senderName;

    const entries = buildEntriesFromGiftData({
      messages: gift.messages,
      itemsMapOrList: gift.items,
      images: gift.images,
      audios: gift.audios
    });

    renderChestSlots(el.inboxChestGrid, entries, null, (slotIndex) => {
      if (slotIndex < state.revealDeck.length) {
        openRevealAt(slotIndex);
      }
    });
  }

  function openRevealAt(index) {
    if (!state.revealDeck.length) return;
    stopActiveAudio();

    const clamped = Math.max(0, Math.min(index, state.revealDeck.length - 1));
    state.revealIndex = clamped;
    el.giftRevealOverlay.hidden = false;

    const gift = state.activeInboxGift;
    el.revealSenderTitle.textContent = gift.senderName;
    el.revealProgress.textContent = `${clamped + 1} / ${state.revealDeck.length}`;

    el.revealDots.innerHTML = '';
    state.revealDeck.forEach((_, idx) => {
      const dot = document.createElement('span');
      dot.className = 'reveal-dot' + (idx === clamped ? ' active' : '');
      el.revealDots.appendChild(dot);
    });

    el.revealCardStage.style.transition = 'none';
    el.revealCardStage.style.transform = '';
    el.revealCardStage.style.opacity = '1';

    const cardNode = renderSingleRevealCard(state.revealDeck[clamped]);
    el.revealCardStage.innerHTML = '';
    el.revealCardStage.appendChild(cardNode);
  }

  function closeRevealOverlay() {
    stopActiveAudio();
    el.giftRevealOverlay.hidden = true;
  }

  // ==================== Drag / Swipe Navigation for Reveal Popup ====================
  function bindRevealDrag() {
    let startX = 0;
    let startY = 0;
    let currentDx = 0;
    let isDragging = false;
    let moved = false;

    function resetPosition() {
      el.revealCardStage.classList.remove('dragging');
      el.revealCardStage.style.transition = 'transform 0.2s ease, opacity 0.2s ease';
      el.revealCardStage.style.transform = '';
      el.revealCardStage.style.opacity = '1';
    }

    el.revealCardStage.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, input, audio, a')) return;
      isDragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      currentDx = 0;
      el.revealCardStage.classList.add('dragging');
      el.revealCardStage.style.transition = 'none';
      if (el.revealCardStage.setPointerCapture) {
        try {
          el.revealCardStage.setPointerCapture(e.pointerId);
        } catch {}
      }
    });

    el.revealCardStage.addEventListener('pointermove', (e) => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (Math.abs(dx) > 6) moved = true;
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dx) < 12) return;

      currentDx = dx;
      const opacity = Math.max(0.45, 1 - Math.abs(dx) / 360);
      el.revealCardStage.style.transform = `translateX(${dx}px) rotate(${dx * 0.025}deg)`;
      el.revealCardStage.style.opacity = String(opacity);
    });

    function finishDrag() {
      if (!isDragging) return;
      isDragging = false;
      const threshold = 55;

      if (currentDx < -threshold) {
        // 왼쪽으로 드래그 -> 다음 카드 (마지막이면 상자 보기)
        if (state.revealIndex < state.revealDeck.length - 1) {
          openRevealAt(state.revealIndex + 1);
        } else {
          closeRevealOverlay();
        }
      } else if (currentDx > threshold) {
        // 오른쪽으로 드래그 -> 이전 카드
        if (state.revealIndex > 0) {
          openRevealAt(state.revealIndex - 1);
        } else {
          resetPosition();
        }
      } else {
        resetPosition();
      }
    }

    el.revealCardStage.addEventListener('pointerup', finishDrag);
    el.revealCardStage.addEventListener('pointercancel', finishDrag);

    // 드래그 후 이미지 클릭 라이트박스 오작동 방지
    el.revealCardStage.addEventListener(
      'click',
      (e) => {
        if (moved) {
          e.stopPropagation();
          e.preventDefault();
          moved = false;
        }
      },
      true
    );
  }

  function renderSingleRevealCard(entry) {
    if (entry.kind === 'message') {
      const card = document.createElement('article');
      card.className = 'book-card';
      card.innerHTML = `
        <div class="book-card-head">
          <span class="book-card-icon">${getGiftTypeIconMarkup('book', 26)}</span>
          <span class="book-card-page">${entry.index + 1}</span>
        </div>
        <p class="book-card-body">${escapeHtml(entry.data.text)}</p>
      `;
      return card;
    }

    if (entry.kind === 'audio') {
      return buildCustomAudioCard(entry.data, entry.index);
    }

    if (entry.kind === 'image') {
      const card = document.createElement('article');
      card.className = 'photo-card';
      card.innerHTML = `
        <div class="photo-card-head">
          ${getGiftTypeIconMarkup('painting', 24)}
          <span>${escapeHtml(entry.data.name || '이미지')}</span>
        </div>
        <img class="gift-photo-thumb" src="${entry.data.dataUrl}" alt="${escapeHtml(entry.data.name || '선물 사진')}">
      `;
      card.querySelector('.gift-photo-thumb').addEventListener('click', () => {
        el.lightboxImg.src = entry.data.dataUrl;
        el.lightboxModal.hidden = false;
      });
      return card;
    }

    // mc_item: 아이콘 + 이름, 갯수는 상단에 작게
    const item = getItemById(entry.data.itemId);
    const card = document.createElement('article');
    card.className = 'mc-item-card';
    card.innerHTML = `
      <span class="mc-item-top-qty">× ${entry.data.count}</span>
      <div class="mc-item-card-slot">${item ? item.svg : ''}</div>
      <span class="mc-item-card-name">${escapeHtml(item ? item.name : entry.data.itemId)}</span>
    `;
    return card;
  }

  function buildCustomAudioCard(aud, idx) {
    const card = document.createElement('article');
    card.className = 'audio-card';
    card.innerHTML = `
      <div class="audio-card-hero">
        <div class="disc-turntable">${getGiftTypeIconMarkup('disc', 40)}</div>
        <div class="audio-card-info">
          <span class="audio-track-tag">트랙 ${idx + 1}</span>
          <span class="audio-track-title">${escapeHtml(aud.name || `오디오 ${idx + 1}`)}</span>
        </div>
      </div>
      <div class="audio-controls-bar">
        <button type="button" class="audio-play-btn" aria-label="재생 또는 일시정지">▶</button>
        <input type="range" class="audio-seek" min="0" max="100" value="0" aria-label="재생 위치">
        <span class="audio-time">0:00 / 0:00</span>
      </div>
    `;

    const audio = new Audio(aud.dataUrl);
    const turntable = card.querySelector('.disc-turntable');
    const playBtn = card.querySelector('.audio-play-btn');
    const seek = card.querySelector('.audio-seek');
    const timeLabel = card.querySelector('.audio-time');

    function syncTime() {
      const cur = audio.currentTime || 0;
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      timeLabel.textContent = `${formatDuration(cur)} / ${formatDuration(dur)}`;
      if (dur > 0) {
        seek.value = String((cur / dur) * 100);
      }
    }

    audio.addEventListener('loadedmetadata', syncTime);
    audio.addEventListener('timeupdate', syncTime);
    audio.addEventListener('play', () => {
      if (state.activeAudioEl && state.activeAudioEl !== audio) {
        state.activeAudioEl.pause();
      }
      state.activeAudioEl = audio;
      turntable.classList.add('playing');
      playBtn.textContent = '⏸';
    });
    audio.addEventListener('pause', () => {
      turntable.classList.remove('playing');
      playBtn.textContent = '▶';
    });
    audio.addEventListener('ended', () => {
      turntable.classList.remove('playing');
      playBtn.textContent = '▶';
      seek.value = '0';
      syncTime();
    });

    playBtn.addEventListener('click', () => {
      if (audio.paused) {
        audio.play().catch(() => showToast('오디오를 재생할 수 없습니다.'));
      } else {
        audio.pause();
      }
    });

    seek.addEventListener('input', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = (Number(seek.value) / 100) * audio.duration;
      }
    });

    return card;
  }

  // ==================== Event Bindings ====================
  function bindEvents() {
    el.loginForm.addEventListener('submit', handleLoginSubmit);

    document.querySelectorAll('.chip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.loginUsername.value = btn.dataset.user || '';
        el.loginPassword.value = btn.dataset.pass || '';
        el.loginForm.requestSubmit();
      });
    });

    el.logoutBtn.addEventListener('click', async () => {
      stopActiveAudio();
      await Api.logout();
      clearChestState();
      showLoginScreen();
    });

    // Floating Send Gift Modal
    el.openSendModalBtn.addEventListener('click', openSendModal);
    el.closeSendModalBtn.addEventListener('click', () => {
      stopSendPreviewAudios();
      el.sendGiftModal.hidden = true;
    });
    el.sendGiftModal.addEventListener('click', (e) => {
      if (e.target === el.sendGiftModal) {
        stopSendPreviewAudios();
        el.sendGiftModal.hidden = true;
      }
    });

    el.changeUserBtn.addEventListener('click', () => showSendPane('users'));

    // + Button & Menu
    el.chestAddFab.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleAddMenu();
    });

    document.addEventListener('click', (e) => {
      if (!el.chestAddMenu.hidden && !e.target.closest('.chest-add-wrap')) {
        closeAddMenu();
      }
    });

    document.querySelectorAll('.add-type-option').forEach((btn) => {
      btn.addEventListener('click', () => openEditorCard(btn.dataset.editor));
    });

    el.closeEditorCardBtn.addEventListener('click', closeEditorCard);

    // Selected Slot Delete / Edit
    el.deleteSelectedSlotBtn.addEventListener('click', deleteSelectedSlot);
    el.editSelectedSlotBtn.addEventListener('click', editSelectedSlot);

    // Multi-message controls
    el.addMessageBtn.addEventListener('click', addOrSaveMessage);
    el.cancelEditMsgBtn.addEventListener('click', cancelEditingMessage);

    // Minecraft Item Filter & Search
    el.mcSearchInput.addEventListener('input', (e) => {
      state.mcSearch = e.target.value;
      state.mcPage = 1;
      renderMcInventory();
    });

    el.mcCategoryTabs.addEventListener('click', (e) => {
      const tab = e.target.closest('.cat-tab');
      if (!tab) return;
      state.mcCategory = tab.dataset.cat;
      state.mcPage = 1;
      el.mcCategoryTabs.querySelectorAll('.cat-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
      renderMcInventory();
    });

    el.mcInventoryPrevBtn.addEventListener('click', () => {
      state.mcPage--;
      renderMcInventory();
    });
    el.mcInventoryNextBtn.addEventListener('click', () => {
      state.mcPage++;
      renderMcInventory();
    });

    // Multi-Photo Upload
    el.giftPhotoInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;

      for (const file of files) {
        if (getSendChestEntries().length >= CHEST_CAPACITY) {
          showToast('상자가 가득 찼습니다.');
          break;
        }
        try {
          const dataUrl = await readFileAsDataUrl(file);
          state.images.push({ id: uid('img'), dataUrl, name: file.name });
        } catch (err) {
          showToast(err.message);
        }
      }

      el.giftPhotoInput.value = '';
      renderSendChest();
    });

    // Multi-Audio Upload
    el.giftAudioInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;

      for (const file of files) {
        if (getSendChestEntries().length >= CHEST_CAPACITY) {
          showToast('상자가 가득 찼습니다.');
          break;
        }
        try {
          const dataUrl = await readFileAsDataUrl(file);
          state.audios.push({ id: uid('aud'), dataUrl, name: file.name });
        } catch (err) {
          showToast(err.message);
        }
      }

      el.giftAudioInput.value = '';
      renderSendChest();
    });

    el.recordAudioBtn.addEventListener('click', toggleAudioRecording);

    el.clearChestBtn.addEventListener('click', () => {
      clearChestState();
      renderMcInventory();
      renderSendChest();
    });
    el.sendGiftBtn.addEventListener('click', handleSendGift);

    // Inbox Modal
    el.fetchReceivedBtn.addEventListener('click', openInboxModal);
    el.treeGiftBoxes.addEventListener('click', openInboxModal);
    el.treeGiftBoxes.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openInboxModal();
      }
    });

    el.inboxBackBtn.addEventListener('click', showInboxUsersView);
    el.closeInboxBtn.addEventListener('click', () => {
      closeRevealOverlay();
      el.inboxModal.hidden = true;
    });
    el.inboxModal.addEventListener('click', (e) => {
      if (e.target === el.inboxModal) {
        closeRevealOverlay();
        el.inboxModal.hidden = true;
      }
    });

    // Reveal Popup
    el.replayRevealBtn.addEventListener('click', () => {
      if (state.activeInboxGift) {
        state.revealDeck = buildRevealDeck(state.activeInboxGift);
        openRevealAt(0);
      }
    });
    el.closeRevealBtn.addEventListener('click', closeRevealOverlay);
    el.giftRevealOverlay.addEventListener('click', (e) => {
      if (e.target === el.giftRevealOverlay) closeRevealOverlay();
    });
    bindRevealDrag();

    el.closeLightboxBtn.addEventListener('click', () => {
      el.lightboxModal.hidden = true;
    });
    el.lightboxModal.addEventListener('click', (e) => {
      if (e.target === el.lightboxModal) el.lightboxModal.hidden = true;
    });
  }

  // ==================== Init ====================
  function init() {
    initSnow();
    bindEvents();

    const existingUser = Api.getCurrentUser();
    if (existingUser) {
      enterApp(existingUser);
    } else {
      showLoginScreen();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
