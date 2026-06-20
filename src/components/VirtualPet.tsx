/* eslint-disable */
"use client";

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { usePet } from '../lib/PetContext';
import { audioEngine } from '../lib/audioEngine';
import { usePetStore, OUTFIT_ITEMS, EquippedItem, OutfitItem } from '../lib/petStore';
import { Heart, Droplet, Utensils, X, Lightbulb, Backpack, MousePointer2 } from 'lucide-react';

// ==========================================
// Draggable Item for the Preview Modal
// ==========================================
const DraggableItem = ({ 
  eq, 
  containerRef, 
  updateItemPosition,
  updateItemSize,
  isSelected,
  onSelect
}: { 
  eq: EquippedItem, 
  containerRef: React.RefObject<HTMLDivElement | null>, 
  updateItemPosition: (id: string, pos: {x: number, y: number}) => void,
  updateItemSize: (id: string, size: number) => void,
  isSelected: boolean,
  onSelect: (id: string) => void
}) => {
  const item = OUTFIT_ITEMS.find(i => i.id === eq.itemId);
  const [pos, setPos] = useState(eq.position);
  const isDragging = useRef(false);

  useEffect(() => { setPos(eq.position); }, [eq.position]);

  const onMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    isDragging.current = true;
    onSelect(eq.itemId);
  };

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const xPct = ((e.clientX - rect.left) / rect.width) * 100;
      const yPct = ((e.clientY - rect.top) / rect.height) * 100;
      setPos({ 
        x: Math.max(0, Math.min(100, xPct)), 
        y: Math.max(0, Math.min(100, yPct)) 
      });
    };
    const onMouseUp = () => {
      if (isDragging.current) {
        isDragging.current = false;
        setPos(currentPos => {
          updateItemPosition(eq.itemId, currentPos);
          return currentPos;
        });
      }
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [containerRef, eq.itemId, updateItemPosition]);

  const onWheel = (e: React.WheelEvent) => {
    e.stopPropagation();
    const delta = e.deltaY < 0 ? 5 : -5;
    updateItemSize(eq.itemId, eq.size + delta);
  };

  if (!item) return null;

  return (
    <div onMouseDown={onMouseDown} onWheel={onWheel} style={{
      position: 'absolute', 
      left: `${pos.x}%`, 
      top: `${pos.y}%`, 
      transform: 'translate(-50%, -50%)',
      cursor: 'move', 
      userSelect: 'none', 
      width: item.image ? `${eq.size}px` : undefined,
      fontSize: item.image ? undefined : `${eq.size}px`,
      zIndex: isSelected ? 20 : 10,
      filter: isSelected 
        ? 'drop-shadow(2px 0 0 white) drop-shadow(-2px 0 0 white) drop-shadow(0 2px 0 white) drop-shadow(0 -2px 0 white)' 
        : 'none',
      transition: 'filter 0.15s ease'
    }}>
      {item.image ? (
        <img src={item.image} draggable={false} style={{ width: '100%', height: 'auto', pointerEvents: 'none', display: 'block' }} />
      ) : (
        item.emoji
      )}
    </div>
  );
}

// ==========================================
// Main Virtual Pet Component
// ==========================================
export default function VirtualPet() {
  const { currentAction } = usePet();
  const { pet, expPct, mood, feedPet, waterPet, hugPet, equipItem, unequipItem, updateItemPosition, updateItemSize } = usePetStore();
  
  const [position, setPosition] = useState({ x: 100, y: 100 });
  const [facingRight, setFacingRight] = useState(true);
  const [isWalking, setIsWalking] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [speech, setSpeech] = useState<string | null>(null);
  const [isSleeping, setIsSleeping] = useState(false);
  const [isDragVisual, setIsDragVisual] = useState(false);
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const petRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  
  const isDragging = useRef(false);
  const dragOffset = useRef({ x: 0, y: 0 });
  const startPos = useRef({ x: 0, y: 0 }); // สำหรับเช็คว่าคลิกหรือลาก
  
  const lastInteractionTime = useRef(Date.now());
  const roamInterval = useRef<NodeJS.Timeout | null>(null);
  const speechTimeout = useRef<NodeJS.Timeout | null>(null);

  const [petSize, setPetSize] = useState(180);

  // Update pet size based on screen
  useEffect(() => {
    const handleResize = () => {
      setPetSize(window.innerWidth < 768 ? 110 : 180);
      setPosition(prev => ({
        x: Math.min(prev.x, window.innerWidth - (window.innerWidth < 768 ? 110 : 180) - 20),
        y: Math.min(prev.y, window.innerHeight - (window.innerWidth < 768 ? 110 : 180) - 20)
      }));
    };
    handleResize(); // Initial call
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const roamingSayings = [
    "หิวไผ่จังเลยกั๊บ~ 🎋",
    "วันนี้อากาศดีจัง ☀️",
    "เดินเล่นซักหน่อย! 🐾",
    "โอ้โห! มีคนอยู่ด้วย 👀",
    "ผมชื่อน้องแพนด้า นะกั๊บ!",
    "ฮ่าๆๆ ป่วนซนๆ! 🐼",
    "เมื่อยขาจังเลย...",
    "ไปทางไหนดีนะ 🤔",
    "ใครๆ ก็รักผม~ 💚",
    "จะหลับแล้วกั๊บ... Zzz",
  ];

  const showSpeech = useCallback((text: string, duration = 3500) => {
    if (speechTimeout.current) clearTimeout(speechTimeout.current);
    setSpeech(text);
    speechTimeout.current = setTimeout(() => setSpeech(null), duration);
  }, []);

  const prevLevel = useRef(pet.level);

  // ตรวจจับการเลเวลอัป
  useEffect(() => {
    if (pet.level > prevLevel.current) {
      audioEngine.playLevelUpSound();
      showSpeech(`เย้! ผมเลเวลอัปเป็น Lv.${pet.level} แล้วกั๊บ! 🎉`, 5000);
      setIsSuccess(true);
      setTimeout(() => setIsSuccess(false), 1500);
    }
    prevLevel.current = pet.level;
  }, [pet.level, showSpeech]);

  // ตั้งตำแหน่งเริ่มต้น
  useEffect(() => {
    setPosition({
      x: window.innerWidth - (window.innerWidth < 768 ? 110 : 180) - 40,
      y: window.innerHeight - (window.innerWidth < 768 ? 110 : 180) - 40,
    });
  }, []);

  // รับ global action
  useEffect(() => {
    if (!currentAction) return;
    setIsSleeping(false);
    lastInteractionTime.current = Date.now();

    if (currentAction.type === 'success') {
      audioEngine.playSuccessSound();
      showSpeech("เย้! บันทึกสำเร็จแล้วกั๊บ! 🎉 ได้ EXP ด้วย!", 4000);
      setIsSuccess(true);
      setTimeout(() => setIsSuccess(false), 1000);
    }
  }, [currentAction, showSpeech]);

  // โลจิกเดิน
  useEffect(() => {
    const movePet = () => {
      if (isDragging.current || isSuccess || showModal) return;

      const now = Date.now();
      if (now - lastInteractionTime.current > 45000) {
        setIsSleeping(true);
        setIsWalking(false);
        return;
      }

      setIsSleeping(false);

      if (Math.random() > 0.8) {
        setIsWalking(true);
        audioEngine.playWalkSound();

        const targetX = Math.max(20, Math.min(
          window.innerWidth - petSize - 20,
          position.x + (Math.random() * 300 - 150)
        ));
        const bottomY = window.innerHeight - petSize - 20;
        const targetY = Math.max(bottomY - 60, Math.min(bottomY + 20,
          position.y + (Math.random() * 40 - 20)
        ));

        setFacingRight(targetX > position.x);
        setPosition({ x: targetX, y: targetY });
        setTimeout(() => setIsWalking(false), 900);

        if (Math.random() < 0.25) {
          const saying = roamingSayings[Math.floor(Math.random() * roamingSayings.length)];
          setTimeout(() => showSpeech(saying, 3000), 400);
        }
      }
    };

    roamInterval.current = setInterval(movePet, 1500);
    return () => { if (roamInterval.current) clearInterval(roamInterval.current); };
  }, [position.x, position.y, isSuccess, showSpeech, showModal]);

  // Drag & Drop สัตว์เลี้ยงหลัก
  const handleMouseDown = (e: React.MouseEvent | React.TouchEvent) => {
    audioEngine.init();
    isDragging.current = true;
    setIsDragVisual(true);
    setIsSleeping(false);
    setIsWalking(false);
    lastInteractionTime.current = Date.now();

    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;

    startPos.current = { x: clientX, y: clientY }; // จำตำแหน่งเริ่ม

    if (petRef.current) {
      const rect = petRef.current.getBoundingClientRect();
      dragOffset.current = { x: clientX - rect.left, y: clientY - rect.top };
    }
  };

  const handleMouseMove = (e: MouseEvent | TouchEvent) => {
    if (!isDragging.current) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    const newX = Math.max(0, Math.min(window.innerWidth - petSize, clientX - dragOffset.current.x));
    const newY = Math.max(0, Math.min(window.innerHeight - petSize, clientY - dragOffset.current.y));
    
    setPosition({ x: newX, y: newY });
  };

  const handleMouseUp = () => { 
    isDragging.current = false; 
    setIsDragVisual(false);
  };

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('touchmove', handleMouseMove, { passive: false });
    window.addEventListener('touchend', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchmove', handleMouseMove);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, []);

  const handleClick = (e: React.MouseEvent) => {
    const dist = Math.hypot(e.clientX - startPos.current.x, e.clientY - startPos.current.y);
    if (dist > 5) return; // ถ้าขยับเมาส์เกิน 5px ถือว่าตั้งใจลาก ไม่ใช่คลิก!

    audioEngine.init();
    audioEngine.playClickSound();
    setIsSleeping(false);
    lastInteractionTime.current = Date.now();
    setShowModal(true);
  };

  const doAction = (actionFn: () => void, text: string) => {
    actionFn();
    audioEngine.playSuccessSound();
    showSpeech(text, 3000);
    setIsSuccess(true);
    setTimeout(() => setIsSuccess(false), 500);
  };

  let animationClass = 'pet-idle';
  if (isDragVisual) animationClass = 'pet-dragged';
  else if (isSuccess) animationClass = 'pet-success';
  else if (isWalking) animationClass = 'pet-walk';
  else if (isSleeping) animationClass = 'pet-sleep';

  // Evolution CSS Filter
  const getPetFilter = (level: number, isSleep: boolean, isMainRoam: boolean) => {
    let baseFilter = '';
    if (level >= 20) {
      baseFilter = 'grayscale(1) brightness(1.5) drop-shadow(0 0 20px rgba(0, 255, 255, 0.8))';
    } else if (level >= 10) {
      baseFilter = 'hue-rotate(240deg) saturate(3) drop-shadow(0 0 15px rgba(128, 0, 128, 0.8))';
    } else if (level >= 5) {
      baseFilter = 'sepia(1) saturate(5) hue-rotate(15deg) drop-shadow(0 0 10px rgba(255, 215, 0, 0.8))';
    }

    const sleepFilter = isSleep ? 'brightness(0.65) ' : '';
    const shadowSize = isMainRoam ? (isSleep ? '8px' : '10px') : '16px';
    const shadowAlpha = isMainRoam ? (isSleep ? '0.25' : '0.28') : '0.2';
    const defaultShadow = `drop-shadow(0px 10px ${shadowSize} rgba(0,0,0,${shadowAlpha}))`;

    return `${sleepFilter} ${baseFilter || defaultShadow}`;
  };

  const renderEquippedItems = (items: EquippedItem[], invertX: boolean = false) => {
    return items.map(eq => {
      const item = OUTFIT_ITEMS.find(i => i.id === eq.itemId);
      if (!item) return null;
      const xPos = invertX ? 100 - eq.position.x : eq.position.x;
      return (
        <div
          key={eq.itemId}
          style={{
            position: 'absolute',
            left: `${xPos}%`,
            top: `${eq.position.y}%`,
            transform: `translate(-50%, -50%) ${invertX ? 'scaleX(-1)' : ''}`, 
            fontSize: item.image ? undefined : `${eq.size}px`,
            width: item.image ? `${eq.size}px` : undefined,
            pointerEvents: 'none',
            lineHeight: 1,
            zIndex: 10,
            filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.15))'
          }}
        >
          {item.image ? <img src={item.image} style={{width:'100%', pointerEvents:'none'}}/> : item.emoji}
        </div>
      );
    });
  };

  return (
    <>
      {/* 1. Roaming Pet */}
      <div
        ref={petRef}
        onMouseDown={handleMouseDown}
        onTouchStart={handleMouseDown}
        onClick={handleClick}
        style={{
          position: 'fixed',
          left: position.x,
          top: position.y,
          width: `${petSize}px`,
          height: `${petSize}px`,
          zIndex: 9990,
          cursor: isDragging.current ? 'grabbing' : 'pointer',
          transition: isDragging.current
            ? 'none'
            : 'left 0.9s cubic-bezier(0.25,0.46,0.45,0.94), top 0.9s cubic-bezier(0.25,0.46,0.45,0.94)',
          userSelect: 'none',
        }}
      >
        {speech && !showModal && (
          <div style={{
            position: 'absolute',
            bottom: 'calc(100% + 10px)',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: '#fffde7',
            border: '3px solid #f9a825',
            borderRadius: '20px',
            padding: '12px 20px',
            fontSize: '15px',
            fontWeight: 700,
            whiteSpace: 'nowrap',
            boxShadow: '0 6px 20px rgba(0,0,0,0.15)',
            pointerEvents: 'none',
            animation: 'petSpeechPopIn 0.3s cubic-bezier(0.175,0.885,0.32,1.275) forwards',
            zIndex: 10,
            color: '#333',
          }}>
            {speech}
            <div style={{
              position: 'absolute',
              bottom: '-12px',
              left: '50%',
              transform: 'translateX(-50%)',
              borderLeft: '10px solid transparent',
              borderRight: '10px solid transparent',
              borderTop: '10px solid #f9a825',
            }} />
          </div>
        )}

        {isSleeping && (
          <div style={{
            position: 'absolute', top: '-24px', right: '8px',
            fontWeight: 'bold', color: '#9e9e9e', fontSize: '26px',
            animation: 'petFloatZzz 2s infinite ease-in-out',
            pointerEvents: 'none', zIndex: 10,
          }}>Zzz</div>
        )}

        {/* Container ขยับ Animation ตามปกติ แต่ไม่โดน Filter สี */}
        <div className={animationClass} style={{
          width: '100%', height: '100%', position: 'relative', transformOrigin: 'bottom center',
          transform: `scaleX(${facingRight ? 1 : -1})`,
        }}>
          {/* นำ Filter สีและแสงมาใส่ที่ตัวรูปแทน เพื่อให้ไอเทมแต่งตัวไม่เปลี่ยนสีตาม */}
          <img 
            src="/pet.png" 
            alt="น้องแพนด้า" 
            draggable={false} 
            style={{ 
              width: '100%', height: '100%', objectFit: 'contain', 
              filter: getPetFilter(pet.level, isSleeping, true),
              transition: 'filter 0.5s ease'
            }} 
          />
          {renderEquippedItems(pet.equippedItems)}
        </div>
      </div>

      {/* 2. Management Modal (Glassmorphism Popup) */}
      {showModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)',
          zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center',
          animation: 'petFadeIn 0.2s ease-out'
        }} onClick={() => setShowModal(false)}>
          
          <div className="pet-modal-content" style={{
            width: '90%', maxWidth: '800px', height: '80%', maxHeight: '550px',
            background: 'rgba(255,255,255,0.9)', backdropFilter: 'blur(16px)',
            borderRadius: '24px', boxShadow: '0 24px 48px rgba(0,0,0,0.2)',
            display: 'flex', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.6)',
            animation: 'petPopIn 0.3s cubic-bezier(0.175,0.885,0.32,1.275)'
          }} onClick={e => e.stopPropagation()}>
            
            {/* Left: Preview & Drag Zone */}
            <div className="pet-modal-preview" style={{ 
              flex: '1', borderRight: '1px solid rgba(0,0,0,0.08)', 
              background: 'linear-gradient(to bottom, rgba(240,248,255,0.5), rgba(224,247,250,0.5))',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              position: 'relative'
            }}>
              <div style={{ position: 'absolute', top: '20px', textAlign: 'center', width: '80%' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ color: '#f57c00', fontWeight: 800, fontSize: '18px' }}>Lv.{pet.level}</span>
                  <span style={{ color: '#333', fontWeight: 700, fontSize: '20px' }}>{pet.name}</span>
                </div>
                <div style={{ width: '100%', height: '8px', backgroundColor: '#eee', borderRadius: '4px', overflow: 'hidden' }}>
                  <div style={{ width: `${expPct}%`, height: '100%', background: 'linear-gradient(90deg, #66bb6a, #43a047)', transition: 'width 0.3s', borderRadius: '4px' }} />
                </div>
                <span style={{ fontSize: '12px', color: '#999', marginTop: '4px', display: 'inline-block' }}>EXP {expPct}%</span>
              </div>
              
              <div ref={previewRef} onClick={() => setSelectedItemId(null)} style={{ width: petSize, height: petSize, position: 'relative', marginTop: '20px' }}>
                <img 
                  src="/pet.png" 
                  draggable={false} 
                  style={{ 
                    width: '100%', height: '100%', objectFit: 'contain', 
                    filter: getPetFilter(pet.level, false, false),
                    transition: 'filter 0.5s ease'
                  }} 
                />
                {pet.equippedItems.map(eq => (
                  <DraggableItem key={eq.itemId} eq={eq} containerRef={previewRef} updateItemPosition={updateItemPosition} updateItemSize={updateItemSize} isSelected={selectedItemId === eq.itemId} onSelect={setSelectedItemId} />
                ))}
              </div>

              <div style={{ position: 'absolute', bottom: '30px', textAlign: 'center' }}>
                <div style={{ background: '#fff', padding: '8px 16px', borderRadius: '20px', fontSize: '14px', color: '#666', boxShadow: '0 4px 12px rgba(0,0,0,0.05)', display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><Lightbulb size={16} color="#f57c00" /> ลากไอเทมเพื่อจัดตำแหน่ง</span>
                  <span style={{ fontSize: '12px', color: '#999', display: 'flex', alignItems: 'center', gap: '4px' }}><MousePointer2 size={12} /> เลื่อนเมาส์วีล (Scroll) เพื่อย่อ/ขยายขนาด</span>
                </div>
              </div>
            </div>

            {/* Right: Controls & Inventory */}
            <div className="pet-modal-controls" style={{ flex: '1.2', padding: '32px', display: 'flex', flexDirection: 'column', gap: '24px', overflowY: 'auto' }}>
              
              {/* Header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, color: '#333', fontSize: '24px' }}>สถานะ & แต่งตัว</h2>
                <button onClick={() => setShowModal(false)} style={{ background: '#f5f5f5', border: 'none', width: '36px', height: '36px', borderRadius: '50%', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666', transition: '0.2s' }}>
                  <X size={20} />
                </button>
              </div>

              {/* Status Section */}
              <div style={{ background: '#fff', padding: '20px', borderRadius: '16px', boxShadow: '0 4px 16px rgba(0,0,0,0.04)', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ fontSize: '15px', fontWeight: 'bold', color: '#555', marginBottom: '4px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>อารมณ์: {mood}</span>
                  <span style={{ color: '#4caf50' }}>Lv.{pet.level}</span>
                </div>
                
                <StatusBar icon={<Utensils size={16} />} label="ความหิว" value={pet.hunger} color="#ffb300" />
                <StatusBar icon={<Droplet size={16} />} label="ความกระหาย" value={pet.thirst} color="#2196f3" />
                <StatusBar icon={<Heart size={16} />} label="ความสุข" value={pet.happiness} color="#e91e63" />

                <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                  <ActionBtn onClick={() => doAction(feedPet, "งั่มๆ อร่อยจัง!")} icon={<Utensils size={20} />} label="ให้อาหาร" color="#fff8e1" textColor="#f57f17" />
                  <ActionBtn onClick={() => doAction(waterPet, "อึกๆ ชื่นใจ!")} icon={<Droplet size={20} />} label="ให้น้ำ" color="#e3f2fd" textColor="#1565c0" />
                  <ActionBtn onClick={() => doAction(hugPet, "รักเจ้านาย!")} icon={<Heart size={20} />} label="ลูบหัว" color="#fce4ec" textColor="#c2185b" />
                </div>
              </div>

              {/* Inventory Section */}
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: '0 0 16px 0', color: '#444', fontSize: '18px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Backpack size={20} color="#555" /> กระเป๋าของตกแต่ง (Pixel Art)
                </h3>
                <div className="pet-inventory-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
                  {OUTFIT_ITEMS.map(item => {
                    const isEquipped = pet.equippedItems.some(eq => eq.itemId === item.id);
                    const isUnlocked = pet.level >= item.unlockLevel;
                    return (
                      <button 
                        key={item.id} 
                        onClick={() => {
                          if (!isUnlocked) return;
                          if (isEquipped) unequipItem(item.id);
                          else equipItem(item);
                        }}
                        style={{
                          aspectRatio: '1',
                          borderRadius: '16px',
                          border: isEquipped ? '2px solid #4caf50' : '2px solid transparent',
                          backgroundColor: isEquipped ? '#e8f5e9' : (isUnlocked ? '#fff' : '#f5f5f5'),
                          boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
                          cursor: isUnlocked ? 'pointer' : 'not-allowed',
                          opacity: isUnlocked ? 1 : 0.6,
                          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px',
                          transition: 'all 0.2s',
                          position: 'relative',
                        }}
                      >
                        {item.image ? (
                          <img src={item.image} style={{ width: '48px', height: '48px', objectFit: 'contain' }} />
                        ) : (
                          <span style={{ fontSize: '32px' }}>{item.emoji}</span>
                        )}
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#555' }}>{item.name}</span>
                        {!isUnlocked && (
                          <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(255,255,255,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '14px', fontSize: '12px', fontWeight: 'bold', color: '#d32f2f' }}>
                            🔒 Lv.{item.unlockLevel}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Styles */}
      <style dangerouslySetInnerHTML={{__html: `
        .pet-idle   { animation: petBreathe 3s infinite ease-in-out; }
        .pet-sleep  { animation: petSleepBreathe 4s infinite ease-in-out; }
        .pet-walk   { animation: petWalkWobble 0.35s infinite linear; }
        .pet-success{ animation: petSuccessJump 0.85s ease-out forwards; }
        .pet-dragged{
          transform: scaleX(${facingRight ? 1 : -1}) scale(1.12) translateY(-12px) !important;
          animation: petDangle 0.5s infinite alternate ease-in-out;
        }

        @keyframes petDangle { 
          0% { transform: scaleX(${facingRight ? 1 : -1}) scale(1.12) translateY(-12px) rotate(-3deg); } 
          100% { transform: scaleX(${facingRight ? 1 : -1}) scale(1.12) translateY(-12px) rotate(3deg); } 
        }
        @keyframes petBreathe { 0%,100% { transform: scaleY(1) translateY(0); } 50% { transform: scaleY(0.95) translateY(4px); } }
        @keyframes petSleepBreathe { 0%,100% { transform: scaleY(0.88) translateY(8px); } 50% { transform: scaleY(0.83) translateY(12px); } }
        @keyframes petWalkWobble { 0%,100% { transform: translateY(0px)  rotate(0deg); } 25% { transform: translateY(-16px) rotate(-9deg); } 50% { transform: translateY(0px)  rotate(0deg); } 75% { transform: translateY(-16px) rotate(9deg); } }
        @keyframes petSuccessJump { 0% { transform: scaleY(1) translateY(0); } 15% { transform: scaleY(0.65) translateY(8px); } 40% { transform: scaleY(1.25) translateY(-60px); } 60% { transform: scaleY(0.95) translateY(-25px); } 80% { transform: scaleY(1.1) translateY(0); } 100%{ transform: scaleY(1) translateY(0); } }
        @keyframes petPopIn { from { transform: scale(0.9); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        @keyframes petSpeechPopIn { from { transform: translateX(-50%) scale(0.9); opacity: 0; } to { transform: translateX(-50%) scale(1); opacity: 1; } }
        @keyframes petFadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes petFloatZzz { 0% { transform: translateY(0) translateX(0) scale(1); opacity: 1; } 50% { transform: translateY(-18px) translateX(10px) scale(1.3); opacity: 0.5; } 100% { transform: translateY(-36px) translateX(20px) scale(1.6); opacity: 0; } }
        
        @media (max-width: 768px) {
          .pet-modal-content {
            flex-direction: column !important;
            height: 95% !important;
            max-height: 90vh !important;
            overflow-y: auto !important;
          }
          .pet-modal-preview {
            flex: none !important;
            height: 320px !important;
            min-height: 320px !important;
            border-right: none !important;
            border-bottom: 1px solid rgba(0,0,0,0.08) !important;
          }
          .pet-modal-controls {
            flex: none !important;
            padding: 20px !important;
            overflow-y: visible !important;
          }
          .pet-inventory-grid {
            grid-template-columns: repeat(auto-fill, minmax(70px, 1fr)) !important;
            gap: 12px !important;
          }
        }
      `}} />
    </>
  );
}

// Helpers
const StatusBar = ({ icon, label, value, color }: { icon: React.ReactNode, label: string, value: number, color: string }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '14px' }}>
    <span style={{ width: '20px', textAlign: 'center', color: color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</span>
    <div style={{ width: '60px', color: '#666', fontSize: '13px' }}>{label}</div>
    <div style={{ flex: 1, height: '10px', backgroundColor: '#f0f0f0', borderRadius: '5px', overflow: 'hidden' }}>
      <div style={{ width: `${value}%`, height: '100%', backgroundColor: value > 30 ? color : '#f44336', transition: 'width 0.4s cubic-bezier(0.4, 0, 0.2, 1)' }} />
    </div>
  </div>
);

const ActionBtn = ({ onClick, icon, label, color, textColor }: { onClick: ()=>void, icon: React.ReactNode, label: string, color: string, textColor: string }) => (
  <button onClick={onClick} style={{ 
    flex: 1, padding: '12px 8px', borderRadius: '12px', border: 'none', 
    backgroundColor: color, color: textColor, fontWeight: 'bold', fontSize: '14px', 
    cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
    boxShadow: '0 4px 12px rgba(0,0,0,0.05)', transition: 'transform 0.1s'
  }}
  onMouseDown={e => e.currentTarget.style.transform = 'scale(0.95)'}
  onMouseUp={e => e.currentTarget.style.transform = 'scale(1)'}
  onMouseLeave={e => e.currentTarget.style.transform = 'scale(1)'}
  >
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: textColor }}>{icon}</span>
    {label}
  </button>
);
