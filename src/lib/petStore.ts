/* eslint-disable */
"use client";

import { useState, useEffect, useCallback } from 'react';

// ==================== Types ====================
export type OutfitCategory = 'hat' | 'glasses' | 'shirt' | 'pants';

export type OutfitItem = {
  id: string;
  name: string;
  emoji: string;
  category: OutfitCategory;
  unlockLevel: number;
  defaultPosition: { x: number; y: number }; // % relative to container
  defaultSize: number;
  image?: string;
};

export type EquippedItem = {
  itemId: string;
  position: { x: number; y: number };
  size: number;
};

export type PetState = {
  name: string;
  level: number;
  exp: number;
  hunger: number;
  thirst: number;
  happiness: number;
  equippedItems: EquippedItem[];
  lastFed: number;
  lastWatered: number;
  lastLogin: number;
  totalSaves: number;
  achievements: string[];
};

// ==================== Outfit Catalog ====================
export const OUTFIT_ITEMS: OutfitItem[] = [
  // หมวก
  { id: 'crown',   name: 'มงกุฎทอง',        emoji: '👑', category: 'hat',     unlockLevel: 1,  defaultPosition: { x: 48, y: -5 }, defaultSize: 80, image: '/items/crown.png' },
  { id: 'tophat',  name: 'หมวกสุภาพ',        emoji: '🎩', category: 'hat',     unlockLevel: 5,  defaultPosition: { x: 48, y: -5 }, defaultSize: 80, image: '/items/tophat.png' },
  { id: 'grad',    name: 'หมวกวิชาการ',      emoji: '🎓', category: 'hat',     unlockLevel: 10, defaultPosition: { x: 48, y: 2  }, defaultSize: 80, image: '/items/grad.png' },
  // แว่นตา
  { id: 'sunglass',name: 'แว่นกันแดด',       emoji: '🕶️', category: 'glasses', unlockLevel: 1,  defaultPosition: { x: 48, y: 32 }, defaultSize: 80, image: '/items/sunglass.png' },
  { id: 'goggles', name: 'แว่นนักวิทย์',     emoji: '🥽', category: 'glasses', unlockLevel: 15, defaultPosition: { x: 48, y: 32 }, defaultSize: 80, image: '/items/goggles.png' },
  // เสื้อ
  { id: 'bow',     name: 'โบว์หวาน',         emoji: '🎀', category: 'shirt',   unlockLevel: 1,  defaultPosition: { x: 48, y: 58 }, defaultSize: 60, image: '/items/bow.png' },
  { id: 'medal',   name: 'เหรียญรางวัล',     emoji: '🏅', category: 'shirt',   unlockLevel: 20, defaultPosition: { x: 48, y: 58 }, defaultSize: 28 },
  // กางเกง
  { id: 'flower',  name: 'ผ้าคาดลายดอก',    emoji: '🌺', category: 'pants',   unlockLevel: 1,  defaultPosition: { x: 48, y: 78 }, defaultSize: 26 },
  { id: 'star',    name: 'เข็มขัดดาวทอง',   emoji: '⭐', category: 'pants',   unlockLevel: 25, defaultPosition: { x: 48, y: 78 }, defaultSize: 26 },
];

// ==================== EXP formula ====================
export function expForLevel(level: number): number {
  return Math.floor(50 * Math.pow(1.18, level - 1));
}

// ==================== Achievement definitions ====================
const ACHIEVEMENTS: { id: string; label: string; check: (p: PetState) => boolean }[] = [
  { id: 'first_save',  label: '📝 บันทึกครั้งแรก',    check: p => p.totalSaves >= 1 },
  { id: 'save10',      label: '🔟 บันทึก 10 ครั้ง',   check: p => p.totalSaves >= 10 },
  { id: 'save50',      label: '🏆 บันทึก 50 ครั้ง',   check: p => p.totalSaves >= 50 },
  { id: 'level5',      label: '⭐ ถึง Level 5',        check: p => p.level >= 5 },
  { id: 'level10',     label: '🌟 ถึง Level 10',       check: p => p.level >= 10 },
  { id: 'level25',     label: '💫 ถึง Level 25',       check: p => p.level >= 25 },
  { id: 'level50',     label: '👑 Max Level! 50',      check: p => p.level >= 50 },
  { id: 'full_stats',  label: '💯 สถิติเต็มทุกอย่าง', check: p => p.hunger >= 100 && p.thirst >= 100 && p.happiness >= 100 },
];

// ==================== Default State ====================
const DEFAULT_STATE: PetState = {
  name: 'น้องแพนด้า',
  level: 1,
  exp: 0,
  hunger: 80,
  thirst: 80,
  happiness: 90,
  equippedItems: [],
  lastFed: Date.now(),
  lastWatered: Date.now(),
  lastLogin: Date.now(),
  totalSaves: 0,
  achievements: [],
};

const STORAGE_KEY = 'hkw_pet_v1';

// ==================== Hook ====================
export function usePetStore() {
  const [pet, setPet] = useState<PetState>(DEFAULT_STATE);
  const [initialized, setInitialized] = useState(false);

  // Load & apply stat decay on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as PetState;
        const now = Date.now();
        const hoursAway = (now - (saved.lastLogin ?? now)) / 3_600_000;
        const hungerDecay   = Math.min(80, Math.floor(hoursAway * 4));
        const thirstDecay   = Math.min(80, Math.floor(hoursAway * 6));
        const happinessDecay = Math.min(60, Math.floor(hoursAway * 3));

        setPet({
          ...saved,
          hunger:    Math.max(0, saved.hunger    - hungerDecay),
          thirst:    Math.max(0, saved.thirst    - thirstDecay),
          happiness: Math.max(0, saved.happiness - happinessDecay),
          lastLogin: now,
        });
      }
    } catch { /* ignore */ }
    setInitialized(true);
  }, []);

  // Save on every change (after init)
  useEffect(() => {
    if (!initialized) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(pet)); } catch { /* ignore */ }
  }, [pet, initialized]);

  // ---- Internal: check & unlock achievements ----
  const checkAchievements = useCallback((newPet: PetState): PetState => {
    const unlocked = [...newPet.achievements];
    for (const ach of ACHIEVEMENTS) {
      if (!unlocked.includes(ach.id) && ach.check(newPet)) {
        unlocked.push(ach.id);
      }
    }
    return { ...newPet, achievements: unlocked };
  }, []);

  // ---- Internal: level up ----
  const applyExp = useCallback((state: PetState, amount: number): PetState => {
    let { exp, level } = state;
    exp += amount;
    while (level < 50 && exp >= expForLevel(level)) {
      exp -= expForLevel(level);
      level++;
    }
    if (level >= 50) { level = 50; exp = 0; }
    return { ...state, exp, level };
  }, []);

  // ==================== Actions ====================
  const feedPet = useCallback(() => {
    setPet(prev => {
      const next = applyExp({
        ...prev,
        hunger:    Math.min(100, prev.hunger    + 30),
        happiness: Math.min(100, prev.happiness + 5),
        lastFed:   Date.now(),
      }, 5);
      return checkAchievements(next);
    });
  }, [applyExp, checkAchievements]);

  const waterPet = useCallback(() => {
    setPet(prev => {
      const next = applyExp({
        ...prev,
        thirst:    Math.min(100, prev.thirst    + 35),
        happiness: Math.min(100, prev.happiness + 3),
        lastWatered: Date.now(),
      }, 3);
      return checkAchievements(next);
    });
  }, [applyExp, checkAchievements]);

  const hugPet = useCallback(() => {
    setPet(prev => {
      const next = applyExp({
        ...prev,
        happiness: Math.min(100, prev.happiness + 15),
      }, 8);
      return checkAchievements(next);
    });
  }, [applyExp, checkAchievements]);

  const recordSave = useCallback(() => {
    setPet(prev => {
      const next = applyExp({
        ...prev,
        totalSaves: prev.totalSaves + 1,
        happiness:  Math.min(100, prev.happiness + 5),
      }, 10);
      return checkAchievements(next);
    });
  }, [applyExp, checkAchievements]);

  const renamePet = useCallback((name: string) => {
    setPet(prev => ({ ...prev, name: name.trim() || prev.name }));
  }, []);

  const equipItem = useCallback((item: OutfitItem) => {
    setPet(prev => {
      const existing = prev.equippedItems.findIndex(e => e.itemId === item.id);
      const newEntry: EquippedItem = {
        itemId: item.id,
        position: { ...item.defaultPosition },
        size: item.defaultSize,
      };
      const items = existing >= 0
        ? prev.equippedItems.map((e, i) => i === existing ? newEntry : e)
        : [...prev.equippedItems, newEntry];
      return { ...prev, equippedItems: items };
    });
  }, []);

  const unequipItem = useCallback((itemId: string) => {
    setPet(prev => ({
      ...prev,
      equippedItems: prev.equippedItems.filter(e => e.itemId !== itemId),
    }));
  }, []);

  const updateItemPosition = useCallback((itemId: string, position: { x: number; y: number }) => {
    setPet(prev => ({
      ...prev,
      equippedItems: prev.equippedItems.map(e =>
        e.itemId === itemId ? { ...e, position } : e
      ),
    }));
  }, []);

  const updateItemSize = useCallback((itemId: string, size: number) => {
    setPet(prev => ({
      ...prev,
      equippedItems: prev.equippedItems.map(e =>
        e.itemId === itemId ? { ...e, size: Math.max(20, Math.min(200, size)) } : e
      ),
    }));
  }, []);

  // ==================== Derived values ====================
  const expToNext = expForLevel(pet.level);
  const expPct    = pet.level >= 50 ? 100 : Math.round((pet.exp / expToNext) * 100);

  const mood =
    pet.hunger < 20  ? '😋 หิวมาก!'   :
    pet.thirst < 20  ? '🥵 กระหายน้ำ' :
    pet.happiness < 30 ? '😢 เศร้าจัง' :
    pet.happiness > 80 ? '🤩 มีความสุขมาก!' :
    '😊 ปกติดี';

  const ACHV_MAP = Object.fromEntries(ACHIEVEMENTS.map(a => [a.id, a.label]));

  return {
    pet,
    expToNext,
    expPct,
    mood,
    achievementList: ACHIEVEMENTS.map(a => ({
      ...a,
      unlocked: pet.achievements.includes(a.id),
    })),
    feedPet,
    waterPet,
    hugPet,
    recordSave,
    renamePet,
    equipItem,
    unequipItem,
    updateItemPosition,
    updateItemSize,
  };
}
