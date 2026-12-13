/**
 * Minecraft Items Catalog with crisp 16x16 pixel-art SVG icons (works 100% offline).
 * Each item has: id, name (Korean), enName, category, rarity, stackable, maxStack, color, svg.
 */
(function (global) {
  function px(rects, viewBox = '0 0 16 16') {
    const body = rects
      .map(([x, y, w, h, fill]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`)
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" shape-rendering="crispEdges">${body}</svg>`;
  }

  const MC_ITEMS = [
    {
      id: 'minecraft:diamond',
      name: '다이아몬드',
      enName: 'Diamond',
      category: '광물',
      rarity: 'rare',
      maxStack: 64,
      svg: px([
        [5, 2, 6, 1, '#1b4d5c'], [3, 3, 2, 1, '#1b4d5c'], [11, 3, 2, 1, '#1b4d5c'],
        [2, 4, 1, 5, '#1b4d5c'], [13, 4, 1, 5, '#1b4d5c'],
        [3, 9, 1, 2, '#1b4d5c'], [12, 9, 1, 2, '#1b4d5c'],
        [4, 11, 2, 2, '#1b4d5c'], [10, 11, 2, 2, '#1b4d5c'],
        [6, 13, 4, 1, '#1b4d5c'],
        [5, 3, 6, 1, '#a9f5f2'], [3, 4, 10, 5, '#4ee4df'],
        [4, 9, 8, 2, '#2ac4be'], [6, 11, 4, 2, '#1c9e99'],
        [4, 4, 3, 2, '#d8fffd'], [5, 6, 2, 2, '#ffffff'],
        [9, 8, 2, 2, '#20a8a3']
      ])
    },
    {
      id: 'minecraft:emerald',
      name: '에메랄드',
      enName: 'Emerald',
      category: '광물',
      rarity: 'uncommon',
      maxStack: 64,
      svg: px([
        [5, 2, 6, 1, '#0b3b19'], [4, 3, 1, 1, '#0b3b19'], [11, 3, 1, 1, '#0b3b19'],
        [3, 4, 1, 8, '#0b3b19'], [12, 4, 1, 8, '#0b3b19'],
        [4, 12, 1, 1, '#0b3b19'], [11, 12, 1, 1, '#0b3b19'], [5, 13, 6, 1, '#0b3b19'],
        [5, 3, 6, 10, '#17dd62'], [4, 4, 8, 8, '#17dd62'],
        [5, 4, 2, 4, '#a2f8b8'], [6, 5, 1, 2, '#ffffff'],
        [8, 7, 3, 4, '#0ca345'], [5, 11, 5, 1, '#087f35']
      ])
    },
    {
      id: 'minecraft:gold_ingot',
      name: '금 주괴',
      enName: 'Gold Ingot',
      category: '광물',
      rarity: 'common',
      maxStack: 64,
      svg: px([
        [4, 4, 8, 1, '#614200'], [2, 5, 2, 2, '#614200'], [12, 5, 2, 2, '#614200'],
        [1, 7, 1, 4, '#614200'], [14, 7, 1, 4, '#614200'],
        [2, 11, 12, 1, '#614200'],
        [4, 5, 8, 2, '#fff078'], [3, 6, 10, 2, '#fcdb28'],
        [2, 8, 12, 3, '#e5a312'], [4, 6, 4, 1, '#ffffff'],
        [9, 9, 4, 1, '#b87607']
      ])
    },
    {
      id: 'minecraft:netherite_ingot',
      name: '네더라이트 주괴',
      enName: 'Netherite Ingot',
      category: '광물',
      rarity: 'rare',
      maxStack: 64,
      svg: px([
        [4, 4, 8, 1, '#1e191c'], [2, 5, 2, 2, '#1e191c'], [12, 5, 2, 2, '#1e191c'],
        [1, 7, 1, 4, '#1e191c'], [14, 7, 1, 4, '#1e191c'],
        [2, 11, 12, 1, '#1e191c'],
        [4, 5, 8, 2, '#6f666c'], [3, 6, 10, 2, '#53494f'],
        [2, 8, 12, 3, '#3b3338'], [4, 6, 3, 1, '#988d94']
      ])
    },
    {
      id: 'minecraft:nether_star',
      name: '네더의 별',
      enName: 'Nether Star',
      category: '특수',
      rarity: 'epic',
      maxStack: 64,
      svg: px([
        [7, 1, 2, 14, '#fff8c9'], [1, 7, 14, 2, '#fff8c9'],
        [5, 3, 6, 10, '#f3e29a'], [3, 5, 10, 6, '#f3e29a'],
        [6, 6, 4, 4, '#ffffff'], [7, 7, 2, 2, '#b9f2ff'],
        [4, 4, 1, 1, '#d8c2ff'], [11, 4, 1, 1, '#d8c2ff'],
        [4, 11, 1, 1, '#d8c2ff'], [11, 11, 1, 1, '#d8c2ff']
      ])
    },
    {
      id: 'minecraft:enchanted_golden_apple',
      name: '마법이 부여된 황금 사과',
      enName: 'Enchanted Golden Apple',
      category: '음식',
      rarity: 'epic',
      maxStack: 64,
      svg: px([
        [7, 1, 2, 2, '#5c3c18'], [9, 2, 2, 1, '#3da83a'],
        [5, 3, 6, 1, '#7a5200'], [3, 4, 2, 1, '#7a5200'], [11, 4, 2, 1, '#7a5200'],
        [2, 5, 1, 7, '#7a5200'], [13, 5, 1, 7, '#7a5200'],
        [3, 12, 2, 1, '#7a5200'], [11, 12, 2, 1, '#7a5200'], [5, 13, 6, 1, '#7a5200'],
        [4, 4, 8, 8, '#ffd43b'], [3, 5, 10, 7, '#f5b700'],
        [5, 5, 2, 3, '#fff6a6'], [6, 6, 1, 1, '#ffffff'],
        [4, 8, 8, 2, '#e288ff'], [6, 4, 3, 2, '#f0a6ff']
      ])
    },
    {
      id: 'minecraft:golden_apple',
      name: '황금 사과',
      enName: 'Golden Apple',
      category: '음식',
      rarity: 'rare',
      maxStack: 64,
      svg: px([
        [7, 1, 2, 2, '#5c3c18'], [9, 2, 2, 1, '#3da83a'],
        [5, 3, 6, 1, '#7a5200'], [3, 4, 2, 1, '#7a5200'], [11, 4, 2, 1, '#7a5200'],
        [2, 5, 1, 7, '#7a5200'], [13, 5, 1, 7, '#7a5200'],
        [3, 12, 2, 1, '#7a5200'], [11, 12, 2, 1, '#7a5200'], [5, 13, 6, 1, '#7a5200'],
        [4, 4, 8, 8, '#ffd43b'], [3, 5, 10, 7, '#f5b700'],
        [5, 5, 2, 3, '#fff6a6'], [6, 6, 1, 1, '#ffffff'],
        [8, 9, 3, 2, '#cc8400']
      ])
    },
    {
      id: 'minecraft:cookie',
      name: '쿠키',
      enName: 'Cookie',
      category: '음식',
      rarity: 'common',
      maxStack: 64,
      svg: px([
        [5, 2, 6, 1, '#6e3f1d'], [3, 3, 2, 1, '#6e3f1d'], [11, 3, 2, 1, '#6e3f1d'],
        [2, 4, 1, 8, '#6e3f1d'], [13, 4, 1, 8, '#6e3f1d'],
        [3, 12, 2, 1, '#6e3f1d'], [11, 12, 2, 1, '#6e3f1d'], [5, 13, 6, 1, '#6e3f1d'],
        [4, 3, 8, 10, '#d88c4a'], [3, 4, 10, 8, '#c77a38'],
        [5, 5, 2, 2, '#4b2711'], [9, 4, 2, 2, '#4b2711'],
        [7, 8, 2, 2, '#4b2711'], [4, 9, 2, 2, '#4b2711'], [10, 9, 2, 2, '#4b2711']
      ])
    },
    {
      id: 'minecraft:cake',
      name: '케이크',
      enName: 'Cake',
      category: '음식',
      rarity: 'common',
      maxStack: 1,
      svg: px([
        [2, 5, 12, 8, '#542d14'],
        [3, 6, 10, 3, '#fff9f0'], [3, 9, 10, 3, '#b86c36'],
        [4, 8, 2, 2, '#fff9f0'], [8, 8, 3, 2, '#fff9f0'],
        [4, 6, 2, 1, '#e02f2f'], [7, 5, 2, 2, '#e02f2f'], [10, 6, 2, 1, '#e02f2f'],
        [3, 10, 10, 1, '#f4d9b5']
      ])
    },
    {
      id: 'minecraft:diamond_sword',
      name: '다이아몬드 검',
      enName: 'Diamond Sword',
      category: '무기/도구',
      rarity: 'common',
      maxStack: 1,
      svg: px([
        [12, 2, 2, 2, '#4ee4df'], [10, 4, 2, 2, '#4ee4df'], [8, 6, 2, 2, '#4ee4df'], [6, 8, 2, 2, '#4ee4df'],
        [11, 3, 2, 1, '#ffffff'], [9, 5, 2, 1, '#ffffff'], [7, 7, 2, 1, '#ffffff'],
        [3, 8, 2, 2, '#1b4d5c'], [6, 11, 2, 2, '#1b4d5c'], [4, 9, 3, 3, '#2ac4be'],
        [3, 11, 2, 2, '#7d4d25'], [2, 12, 2, 2, '#543216']
      ])
    },
    {
      id: 'minecraft:netherite_sword',
      name: '네더라이트 검',
      enName: 'Netherite Sword',
      category: '무기/도구',
      rarity: 'rare',
      maxStack: 1,
      svg: px([
        [12, 2, 2, 2, '#5a5056'], [10, 4, 2, 2, '#5a5056'], [8, 6, 2, 2, '#5a5056'], [6, 8, 2, 2, '#5a5056'],
        [11, 3, 2, 1, '#988d94'], [9, 5, 2, 1, '#988d94'], [7, 7, 2, 1, '#988d94'],
        [3, 8, 2, 2, '#241e21'], [6, 11, 2, 2, '#241e21'], [4, 9, 3, 3, '#3b3338'],
        [3, 11, 2, 2, '#694022'], [2, 12, 2, 2, '#fcdb28']
      ])
    },
    {
      id: 'minecraft:trident',
      name: '삼지창',
      enName: 'Trident',
      category: '무기/도구',
      rarity: 'rare',
      maxStack: 1,
      svg: px([
        [12, 1, 2, 2, '#55e0d4'], [10, 3, 2, 2, '#55e0d4'], [13, 4, 2, 2, '#55e0d4'],
        [9, 1, 2, 2, '#55e0d4'], [10, 4, 2, 2, '#2ba59b'],
        [8, 6, 2, 2, '#2ba59b'], [6, 8, 2, 2, '#2ba59b'], [4, 10, 2, 2, '#2ba59b'],
        [2, 12, 2, 2, '#1f6f6a']
      ])
    },
    {
      id: 'minecraft:elytra',
      name: '겉날개',
      enName: 'Elytra',
      category: '특수',
      rarity: 'uncommon',
      maxStack: 1,
      svg: px([
        [6, 2, 4, 2, '#5f5b6b'],
        [3, 4, 4, 7, '#8e8a9c'], [9, 4, 4, 7, '#8e8a9c'],
        [2, 6, 3, 6, '#757184'], [11, 6, 3, 6, '#757184'],
        [4, 5, 2, 4, '#b8b3c7'], [10, 5, 2, 4, '#b8b3c7'],
        [3, 11, 2, 2, '#524e5e'], [11, 11, 2, 2, '#524e5e']
      ])
    },
    {
      id: 'minecraft:totem_of_undying',
      name: '불사의 토템',
      enName: 'Totem of Undying',
      category: '특수',
      rarity: 'uncommon',
      maxStack: 1,
      svg: px([
        [5, 2, 6, 4, '#ffd43b'], [2, 6, 12, 2, '#f5b700'],
        [6, 6, 4, 6, '#ffd43b'], [5, 12, 6, 2, '#cc8400'],
        [6, 3, 1, 1, '#1ee05c'], [9, 3, 1, 1, '#1ee05c'],
        [7, 5, 2, 1, '#a66b00'], [3, 7, 2, 1, '#fff6a6'], [11, 7, 2, 1, '#fff6a6']
      ])
    },
    {
      id: 'minecraft:ender_pearl',
      name: '엔더 진주',
      enName: 'Ender Pearl',
      category: '특수',
      rarity: 'common',
      maxStack: 16,
      svg: px([
        [5, 2, 6, 12, '#105e54'], [3, 4, 10, 8, '#105e54'], [2, 5, 12, 6, '#105e54'],
        [4, 4, 8, 8, '#1c8c7c'], [5, 5, 5, 5, '#34d1b9'],
        [6, 5, 2, 2, '#b9fff4']
      ])
    },
    {
      id: 'minecraft:enchanted_book',
      name: '마법이 부여된 책',
      enName: 'Enchanted Book',
      category: '특수',
      rarity: 'uncommon',
      maxStack: 1,
      svg: px([
        [3, 3, 10, 10, '#5a321a'], [4, 4, 8, 8, '#9b4dff'],
        [5, 5, 6, 6, '#c78cff'], [3, 7, 10, 2, '#e33b3b'],
        [7, 6, 2, 4, '#ffd43b'], [4, 11, 8, 1, '#fff5d6']
      ])
    },
    {
      id: 'minecraft:music_disc_cat',
      name: '음반 (Cat)',
      enName: 'Music Disc',
      category: '특수',
      rarity: 'rare',
      maxStack: 1,
      svg: px([
        [5, 2, 6, 12, '#18181c'], [3, 4, 10, 8, '#18181c'], [2, 5, 12, 6, '#18181c'],
        [4, 4, 8, 8, '#282830'], [6, 6, 4, 4, '#36d959'],
        [7, 7, 2, 2, '#18181c'], [4, 6, 1, 3, '#525260'], [11, 6, 1, 3, '#525260']
      ])
    },
    {
      id: 'minecraft:redstone',
      name: '레드스톤 가루',
      enName: 'Redstone Dust',
      category: '광물',
      rarity: 'common',
      maxStack: 64,
      svg: px([
        [7, 4, 2, 2, '#ff3333'], [5, 6, 6, 4, '#d91616'],
        [3, 8, 10, 3, '#b80c0c'], [4, 11, 8, 2, '#8c0606'],
        [6, 7, 2, 1, '#ff9494'], [9, 9, 2, 1, '#ff6666']
      ])
    },
    {
      id: 'minecraft:tnt',
      name: 'TNT',
      enName: 'TNT',
      category: '블록',
      rarity: 'common',
      maxStack: 64,
      svg: px([
        [2, 2, 12, 12, '#c8281c'],
        [2, 6, 12, 4, '#f0f0f0'],
        [3, 7, 3, 1, '#1e1e1e'], [4, 7, 1, 2, '#1e1e1e'],
        [7, 7, 1, 2, '#1e1e1e'], [8, 7, 1, 2, '#1e1e1e'],
        [10, 7, 3, 1, '#1e1e1e'], [11, 7, 1, 2, '#1e1e1e'],
        [2, 2, 3, 4, '#a61e14'], [11, 10, 3, 4, '#a61e14']
      ])
    },
    {
      id: 'minecraft:beacon',
      name: '신호기',
      enName: 'Beacon',
      category: '블록',
      rarity: 'rare',
      maxStack: 64,
      svg: px([
        [2, 2, 12, 12, '#7ce8f0'], [3, 3, 10, 10, '#c2fbff'],
        [5, 5, 6, 6, '#ffffff'], [6, 6, 4, 4, '#47d9e8'],
        [3, 11, 10, 2, '#2b2038']
      ])
    },
    {
      id: 'minecraft:sweet_berries',
      name: '달콤한 열매',
      enName: 'Sweet Berries',
      category: '음식',
      rarity: 'common',
      maxStack: 64,
      svg: px([
        [6, 2, 4, 2, '#2d8a34'], [4, 4, 8, 2, '#3db846'],
        [3, 6, 4, 4, '#d92121'], [8, 7, 4, 4, '#b81414'],
        [6, 9, 4, 4, '#e83535'], [4, 7, 1, 1, '#ff9494'], [9, 8, 1, 1, '#ff9494']
      ])
    },
    {
      id: 'minecraft:chest',
      name: '상자 (선물 상자)',
      enName: 'Chest',
      category: '블록',
      rarity: 'common',
      maxStack: 64,
      svg: px([
        [2, 2, 12, 12, '#5e3c18'], [3, 3, 10, 10, '#b87a38'],
        [2, 6, 12, 1, '#3b240c'], [7, 5, 2, 3, '#d9dce0'],
        [3, 3, 10, 1, '#d4944e']
      ])
    }
  ];

  const MC_GIFT_ICONS = {
    // 책 아이콘 (깃펜과 책 / Book & Quill 느낌)
    book: px([
      [3, 2, 9, 12, '#4a2712'],
      [4, 3, 7, 10, '#8c4c27'],
      [5, 4, 6, 8, '#f5ebd6'],
      [6, 5, 4, 1, '#5a4636'],
      [6, 7, 4, 1, '#5a4636'],
      [6, 9, 3, 1, '#5a4636'],
      [11, 2, 2, 5, '#ffffff'],
      [10, 6, 2, 2, '#d8d2c5'],
      [9, 8, 2, 2, '#4a2712'],
      [4, 3, 1, 10, '#633317']
    ]),
    // 그림 아이콘 (마인크래프트 Painting)
    painting: px([
      [1, 2, 14, 12, '#5c3818'],
      [2, 3, 12, 10, '#9c6631'],
      [3, 4, 10, 8, '#7dd3fc'],
      [3, 8, 10, 4, '#34a853'],
      [5, 6, 3, 3, '#facc15'],
      [9, 7, 4, 2, '#e2e8f0'],
      [4, 9, 3, 3, '#1e7e34'],
      [10, 9, 2, 3, '#c83e3b'],
      [2, 3, 12, 1, '#b87d42']
    ]),
    // 음반 아이콘 (마인크래프트 Music Disc)
    disc: px([
      [5, 2, 6, 1, '#1b1b22'], [3, 3, 2, 1, '#1b1b22'], [11, 3, 2, 1, '#1b1b22'],
      [2, 4, 1, 8, '#1b1b22'], [13, 4, 1, 8, '#1b1b22'],
      [3, 12, 2, 1, '#1b1b22'], [11, 12, 2, 1, '#1b1b22'], [5, 13, 6, 1, '#1b1b22'],
      [4, 3, 8, 10, '#2e2e38'], [3, 4, 10, 8, '#2e2e38'],
      [4, 5, 2, 3, '#525266'], [10, 8, 2, 3, '#525266'],
      [6, 6, 4, 4, '#e63946'],
      [7, 7, 2, 2, '#1b1b22']
    ]),
    // 마인크래프트 아이템 아이콘 (상자/에메랄드)
    item: px([
      [2, 2, 12, 12, '#5e3c18'],
      [3, 3, 10, 10, '#c4833d'],
      [2, 6, 12, 1, '#3b240c'],
      [7, 5, 2, 3, '#e2e8f0'],
      [3, 3, 10, 1, '#dda059']
    ])
  };

  global.MC_ITEMS = MC_ITEMS;
  global.MC_GIFT_ICONS = MC_GIFT_ICONS;
})(window);
