/**
 * API Adapter Layer
 * ------------------------------------------------------------------
 * 현재는 백엔드 API 연결 전 테스트용 Mock 모드(USE_MOCK_API = true)로 동작합니다.
 * 추후 실제 API 서버를 구축한 뒤 USE_MOCK_API = false 로 변경하고,
 * API_BASE_URL 및 각 메서드의 fetch 경로를 서버 스펙에 맞게 연결하면 됩니다.
 */
(function (global) {
  const API_CONFIG = {
    USE_MOCK_API: true,
    API_BASE_URL: 'https://api.example.com/v1', // TODO: 실제 API 주소로 변경
    STORAGE_KEYS: {
      SESSION: 'xmas_mc_session_v1',
      GIFTS: 'xmas_mc_gifts_v2'
    }
  };

  // 테스트용 임의 유저 목록 (추후 GET /users 로 대체)
  const MOCK_USERS = [
    { id: 'admin', username: 'admin', displayName: '산타 관리자', role: 'ADMIN' },
    { id: 'steve', username: 'steve', displayName: '스티브 (Steve)', role: 'USER' },
    { id: 'alex', username: 'alex', displayName: '알렉스 (Alex)', role: 'USER' },
    { id: 'creeper', username: 'creeper', displayName: '크리퍼 (Creeper)', role: 'USER' },
    { id: 'enderman', username: 'enderman', displayName: '엔더맨 (Enderman)', role: 'USER' },
    { id: 'villager', username: 'villager', displayName: '주민 (Villager)', role: 'USER' },
    { id: 'fox', username: 'fox', displayName: '북극여우 (Snow Fox)', role: 'USER' },
    { id: 'bee', username: 'bee', displayName: '꿀벌 (Bee)', role: 'USER' },
    { id: 'allay', username: 'allay', displayName: '알레이 (Allay)', role: 'USER' }
  ];

  // 테스트용 임의 비밀번호 테이블 (테스트 편의를 위해 1234 허용)
  const MOCK_PASSWORDS = {
    admin: '1234',
    steve: '1234',
    alex: '1234',
    creeper: '1234',
    enderman: '1234',
    villager: '1234',
    fox: '1234',
    bee: '1234',
    allay: '1234'
  };

  // 샘플 이미지 Data URL (SVG 기반 크리스마스 카드)
  function createSamplePhotoDataUrl(title, bgTop, bgBot, accent) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="220" viewBox="0 0 360 220">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${bgTop}"/>
          <stop offset="100%" stop-color="${bgBot}"/>
        </linearGradient>
      </defs>
      <rect width="360" height="220" fill="url(#sky)"/>
      <circle cx="295" cy="48" r="22" fill="#fff3c4"/>
      <rect y="162" width="360" height="58" fill="#fdf8f2"/>
      <polygon points="180,32 132,102 228,102" fill="#2f6f4e"/>
      <polygon points="180,68 118,136 242,136" fill="#255c40"/>
      <polygon points="180,98 104,166 256,166" fill="#1d4932"/>
      <rect x="170" y="166" width="20" height="18" fill="#8b5a3c"/>
      <polygon points="180,16 184,26 194,26 186,32 189,42 180,36 171,42 174,32 166,26 176,26" fill="#f5b841"/>
      <circle cx="162" cy="88" r="5" fill="${accent}"/>
      <circle cx="198" cy="112" r="5" fill="#f5b841"/>
      <circle cx="152" cy="140" r="5" fill="#fff3d6"/>
      <circle cx="208" cy="146" r="5" fill="${accent}"/>
      <text x="180" y="204" text-anchor="middle" fill="#2d221c" font-family="sans-serif" font-size="13" font-weight="bold">${title}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  // 샘플 오디오 Data URL (짧은 크리스마스 멜로디 WAV를 메모리에서 생성)
  function createSampleAudioDataUrl(notes) {
    const sampleRate = 8000;
    const sequence = notes || [
      [659.25, 0.16], [659.25, 0.16], [659.25, 0.30],
      [659.25, 0.16], [659.25, 0.16], [659.25, 0.30],
      [659.25, 0.16], [783.99, 0.16], [523.25, 0.22], [587.33, 0.12], [659.25, 0.42]
    ];
    const totalSamples = Math.floor(
      sequence.reduce((acc, [, dur]) => acc + dur + 0.04, 0) * sampleRate
    );
    const buffer = new ArrayBuffer(44 + totalSamples * 2);
    const view = new DataView(buffer);

    function writeStr(offset, str) {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    }

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + totalSamples * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, totalSamples * 2, true);

    let cursor = 0;
    sequence.forEach(([freq, dur]) => {
      const len = Math.floor(dur * sampleRate);
      const gap = Math.floor(0.04 * sampleRate);
      for (let i = 0; i < len && cursor < totalSamples; i++) {
        const env = Math.min(1, i / 100) * Math.max(0, 1 - i / len);
        const val = Math.sin((2 * Math.PI * freq * i) / sampleRate) * 0.35 * env;
        view.setInt16(44 + cursor * 2, Math.floor(val * 32767), true);
        cursor++;
      }
      for (let g = 0; g < gap && cursor < totalSamples; g++) {
        view.setInt16(44 + cursor * 2, 0, true);
        cursor++;
      }
    });

    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return 'data:audio/wav;base64,' + btoa(binary);
  }

  function normalizeGift(g) {
    const messages = Array.isArray(g.messages)
      ? g.messages
      : g.message
        ? [{ id: 'msg_legacy', text: g.message }]
        : [];
    const images = Array.isArray(g.images)
      ? g.images
      : g.imageDataUrl
        ? [{ id: 'img_legacy', dataUrl: g.imageDataUrl, name: g.imageName || 'image' }]
        : [];
    const audios = Array.isArray(g.audios)
      ? g.audios
      : g.audioDataUrl
        ? [{ id: 'aud_legacy', dataUrl: g.audioDataUrl, name: g.audioName || 'audio' }]
        : [];

    return {
      ...g,
      messages,
      items: Array.isArray(g.items) ? g.items : [],
      images,
      audios
    };
  }

  function getSeedGifts() {
    const now = Date.now();
    return [
      {
        id: 'gift_seed_steve',
        senderId: 'steve',
        senderName: '스티브 (Steve)',
        recipientId: 'admin',
        recipientName: '산타 관리자',
        messages: [
          {
            id: 'm1',
            text: '메리 크리스마스! 겨울 서버 준비하시느라 정말 고생 많으셨어요. 광산에서 캔 다이아몬드랑 황금 사과 보냅니다!'
          },
          {
            id: 'm2',
            text: '추운 겨울 감기 조심하시고, 따뜻한 연말 보내세요.'
          }
        ],
        items: [
          { itemId: 'minecraft:diamond', count: 12 },
          { itemId: 'minecraft:enchanted_golden_apple', count: 2 }
        ],
        images: [
          {
            id: 'i1',
            dataUrl: createSamplePhotoDataUrl('Winter Base Tree', '#f6e7d8', '#ead3be', '#c83e3b'),
            name: 'winter_base_tree.svg'
          },
          {
            id: 'i2',
            dataUrl: createSamplePhotoDataUrl('Snowy Night Cabin', '#e8d5c4', '#d5b9a3', '#e09f3e'),
            name: 'snowy_cabin.svg'
          }
        ],
        audios: [
          {
            id: 'a1',
            dataUrl: createSampleAudioDataUrl(),
            name: '징글벨 오르골 연주.wav'
          },
          {
            id: 'a2',
            dataUrl: createSampleAudioDataUrl([
              [523.25, 0.2], [587.33, 0.2], [659.25, 0.2], [783.99, 0.4]
            ]),
            name: '스티브의 짧은 인사 차임.wav'
          }
        ],
        createdAt: new Date(now - 1000 * 60 * 35).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 35).toISOString(),
        isRead: false
      },
      {
        id: 'gift_seed_alex',
        senderId: 'alex',
        senderName: '알렉스 (Alex)',
        recipientId: 'admin',
        recipientName: '산타 관리자',
        messages: [
          {
            id: 'm3',
            text: '오븐에서 갓 구운 케이크랑 달콤한 열매예요! 디저트 맛있게 드세요.'
          }
        ],
        items: [
          { itemId: 'minecraft:cake', count: 1 },
          { itemId: 'minecraft:sweet_berries', count: 32 }
        ],
        images: [],
        audios: [],
        createdAt: new Date(now - 1000 * 60 * 90).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 90).toISOString(),
        isRead: false
      },
      {
        id: 'gift_seed_creeper',
        senderId: 'creeper',
        senderName: '크리퍼 (Creeper)',
        recipientId: 'admin',
        recipientName: '산타 관리자',
        messages: [
          {
            id: 'm4',
            text: '치지직... 걱정 마세요, 오늘은 폭발 안 하고 조용히 선물만 놓고 갑니다!'
          }
        ],
        items: [
          { itemId: 'minecraft:tnt', count: 3 },
          { itemId: 'minecraft:music_disc_cat', count: 1 }
        ],
        images: [],
        audios: [
          {
            id: 'a3',
            dataUrl: createSampleAudioDataUrl([
              [440, 0.14], [554.37, 0.14], [659.25, 0.28], [880, 0.35]
            ]),
            name: '크리퍼의 크리스마스 비트.wav'
          }
        ],
        createdAt: new Date(now - 1000 * 60 * 140).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 140).toISOString(),
        isRead: true
      },
      {
        id: 'gift_seed_enderman',
        senderId: 'enderman',
        senderName: '엔더맨 (Enderman)',
        recipientId: 'admin',
        recipientName: '산타 관리자',
        messages: [
          {
            id: 'm5',
            text: '순간이동으로 가장 먼저 배달했어요. 네더의 별처럼 빛나는 한 해 되길!'
          }
        ],
        items: [
          { itemId: 'minecraft:ender_pearl', count: 16 },
          { itemId: 'minecraft:nether_star', count: 1 }
        ],
        images: [
          {
            id: 'i3',
            dataUrl: createSamplePhotoDataUrl('Enderman Gift Delivery', '#f3dfd0', '#e3c4ad', '#2f6f4e'),
            name: 'enderman_delivery.svg'
          }
        ],
        audios: [],
        createdAt: new Date(now - 1000 * 60 * 210).toISOString(),
        updatedAt: new Date(now - 1000 * 60 * 210).toISOString(),
        isRead: true
      }
    ];
  }

  function loadStoredGifts() {
    try {
      const raw = localStorage.getItem(API_CONFIG.STORAGE_KEYS.GIFTS);
      if (!raw) {
        const seeds = getSeedGifts();
        localStorage.setItem(API_CONFIG.STORAGE_KEYS.GIFTS, JSON.stringify(seeds));
        return seeds;
      }
      return JSON.parse(raw).map(normalizeGift);
    } catch {
      return getSeedGifts();
    }
  }

  function saveStoredGifts(gifts) {
    try {
      localStorage.setItem(API_CONFIG.STORAGE_KEYS.GIFTS, JSON.stringify(gifts));
    } catch (err) {
      console.warn('localStorage 용량 초과 또는 접근 불가:', err);
    }
  }

  function delay(ms = 260) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  const ApiClient = {
    config: API_CONFIG,

    async login(username, password) {
      if (!API_CONFIG.USE_MOCK_API) {
        const res = await fetch(`${API_CONFIG.API_BASE_URL}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        if (!res.ok) throw new Error('로그인에 실패했습니다.');
        const data = await res.json();
        sessionStorage.setItem(API_CONFIG.STORAGE_KEYS.SESSION, JSON.stringify(data));
        return data.user;
      }

      await delay(250);
      const id = (username || '').trim().toLowerCase();
      const user = MOCK_USERS.find((u) => u.username === id);
      if (!user || MOCK_PASSWORDS[id] !== password) {
        throw new Error('아이디 또는 비밀번호가 올바르지 않습니다. (테스트: admin / 1234)');
      }

      const session = { token: `mock-jwt-${id}-${Date.now()}`, user };
      sessionStorage.setItem(API_CONFIG.STORAGE_KEYS.SESSION, JSON.stringify(session));
      return user;
    },

    async logout() {
      sessionStorage.removeItem(API_CONFIG.STORAGE_KEYS.SESSION);
    },

    getCurrentUser() {
      try {
        const raw = sessionStorage.getItem(API_CONFIG.STORAGE_KEYS.SESSION);
        if (!raw) return null;
        return JSON.parse(raw).user || null;
      } catch {
        return null;
      }
    },

    async getUsers() {
      if (!API_CONFIG.USE_MOCK_API) {
        const res = await fetch(`${API_CONFIG.API_BASE_URL}/users`);
        if (!res.ok) throw new Error('유저 목록을 불러오지 못했습니다.');
        return res.json();
      }

      await delay(180);
      return [...MOCK_USERS];
    },

    /**
     * 선물 전송 또는 기존 선물 수정 (유저당 1회 제한 -> 이미 보낸 경우 덮어쓰기 수정)
     * Real API 연동 예시: PUT /gifts/to/{recipientId}
     */
    async sendGift(payload) {
      const currentUser = this.getCurrentUser();
      if (!currentUser) throw new Error('로그인이 필요합니다.');

      if (!API_CONFIG.USE_MOCK_API) {
        const res = await fetch(`${API_CONFIG.API_BASE_URL}/gifts`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error('선물 전송/수정에 실패했습니다.');
        return res.json();
      }

      await delay(300);
      const recipient = MOCK_USERS.find((u) => u.id === payload.recipientId);
      if (!recipient) throw new Error('받는 유저를 찾을 수 없습니다.');

      const gifts = loadStoredGifts();
      const existingIdx = gifts.findIndex(
        (g) => g.senderId === currentUser.id && g.recipientId === recipient.id
      );

      const nowIso = new Date().toISOString();
      const body = {
        messages: payload.messages || [],
        items: payload.items || [],
        images: payload.images || [],
        audios: payload.audios || []
      };

      if (existingIdx !== -1) {
        const updated = {
          ...gifts[existingIdx],
          ...body,
          updatedAt: nowIso,
          isRead: false
        };
        gifts[existingIdx] = updated;
        saveStoredGifts(gifts);
        return { ...updated, _wasUpdated: true };
      }

      const newGift = {
        id: 'gift_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        senderId: currentUser.id,
        senderName: currentUser.displayName,
        recipientId: recipient.id,
        recipientName: recipient.displayName,
        ...body,
        createdAt: nowIso,
        updatedAt: nowIso,
        isRead: false
      };

      gifts.unshift(newGift);
      saveStoredGifts(gifts);
      return { ...newGift, _wasUpdated: false };
    },

    /**
     * 내가 보낸 선물 목록 조회 (유저당 1회 전송 여부 및 수정용 데이터 로드)
     */
    async fetchSentGifts() {
      const currentUser = this.getCurrentUser();
      if (!currentUser) return [];

      if (!API_CONFIG.USE_MOCK_API) {
        const res = await fetch(`${API_CONFIG.API_BASE_URL}/gifts/sent`);
        if (!res.ok) throw new Error('보낸 선물 목록을 불러오지 못했습니다.');
        return res.json();
      }

      const gifts = loadStoredGifts();
      return gifts.filter((g) => g.senderId === currentUser.id);
    },

    /**
     * 내게 온 선물 API로 받아오기
     * Real API 연동 예시: GET /gifts/received
     */
    async fetchReceivedGifts() {
      const currentUser = this.getCurrentUser();
      if (!currentUser) throw new Error('로그인이 필요합니다.');

      if (!API_CONFIG.USE_MOCK_API) {
        const res = await fetch(`${API_CONFIG.API_BASE_URL}/gifts/received`);
        if (!res.ok) throw new Error('선물 목록을 받아오지 못했습니다.');
        return res.json();
      }

      await delay(280);
      const gifts = loadStoredGifts();
      return gifts.filter((g) => g.recipientId === currentUser.id);
    },

    async markGiftAsRead(giftId) {
      if (!API_CONFIG.USE_MOCK_API) {
        await fetch(`${API_CONFIG.API_BASE_URL}/gifts/${giftId}/read`, { method: 'PATCH' });
        return;
      }
      const gifts = loadStoredGifts();
      const target = gifts.find((g) => g.id === giftId);
      if (target) {
        target.isRead = true;
        saveStoredGifts(gifts);
      }
    }
  };

  global.ChristmasApi = ApiClient;
})(window);
