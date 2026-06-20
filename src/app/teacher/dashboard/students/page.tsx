/* eslint-disable */
'use client'

import { useState, useEffect, useMemo, useRef } from 'react'
import styles from './page.module.css'
import {
  Users, Search, Calendar, ChevronDown,
  CheckCircle, XCircle, Clock, Minus, School,
  TrendingUp, BarChart3, BookOpen, List,
  Building2, GraduationCap, Library
} from 'lucide-react'
import { classData } from '@/data/mockStudents'
import { db } from '@/lib/firebase'
import { doc, getDoc } from 'firebase/firestore'
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid
} from 'recharts'

const CHART_COLORS = {
  present: '#34C759',
  late: '#FF9F0A',
  leave: '#007AFF',
  absent: '#FF3B30',
  unknown: '#AEAEB2',
}

const LEVEL_FILTERS: { key: LevelFilter; label: string; sub: string; icon: React.ReactNode }[] = [
  { key: 'all', label: 'ทั้งหมด', sub: 'ทั้งโรงเรียน', icon: <Building2 size={17} strokeWidth={2.2} /> },
  { key: 'primary', label: 'ประถมศึกษา', sub: 'ป.1 – ป.6', icon: <Library size={17} strokeWidth={2.2} /> },
  { key: 'secondary', label: 'มัธยมศึกษา', sub: 'ม.1 – ม.6', icon: <GraduationCap size={17} strokeWidth={2.2} /> },
]

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color?: string; fill?: string }>; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className={styles.chartTooltip}>
      {label && <div className={styles.chartTooltipLabel}>{label}</div>}
      {payload.filter(p => p.value > 0).map(p => (
        <div key={p.name} className={styles.chartTooltipRow}>
          <span className={styles.chartTooltipDot} style={{ background: p.color || p.fill }} />
          <span className={styles.chartTooltipName}>{p.name}</span>
          <span className={styles.chartTooltipVal}>{p.value} คน</span>
        </div>
      ))}
    </div>
  )
}

function DonutTooltip({ active, payload }: { active?: boolean; payload?: Array<{ name: string; value: number; payload: { color: string } }> }) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  return (
    <div className={styles.chartTooltip}>
      <div className={styles.chartTooltipRow}>
        <span className={styles.chartTooltipDot} style={{ background: item.payload.color }} />
        <span className={styles.chartTooltipName}>{item.name}</span>
        <span className={styles.chartTooltipVal}>{item.value} คน</span>
      </div>
    </div>
  )
}

type AttendanceStatus = 'present' | 'late' | 'leave' | 'absent' | 'unknown'
type LevelFilter = 'all' | 'primary' | 'secondary'
type ViewFilter = 'all' | `grade:${string}` | `class:${string}`

const STATUS_CONFIG: Record<AttendanceStatus, { label: string; color: string; bg: string; icon: React.ReactNode }> = {
  present: { label: 'มาเรียน', color: '#16a34a', bg: '#dcfce7', icon: <CheckCircle size={14} /> },
  late:    { label: 'สาย',    color: '#d97706', bg: '#fef3c7', icon: <Clock size={14} /> },
  leave:   { label: 'ลา',     color: '#2563eb', bg: '#dbeafe', icon: <BookOpen size={14} /> },
  absent:  { label: 'ขาด',   color: '#dc2626', bg: '#fee2e2', icon: <XCircle size={14} /> },
  unknown: { label: 'ยังไม่เช็ค', color: '#6b7280', bg: '#f3f4f6', icon: <Minus size={14} /> },
}

const PRIMARY_CLASSES = ['ป.1/1','ป.1/2','ป.2/1','ป.2/2','ป.2/3','ป.3/1','ป.3/2','ป.3/3','ป.4/1','ป.4/2','ป.4/3','ป.4/4','ป.5/1','ป.5/2','ป.5/3','ป.5/4','ป.6/1','ป.6/2','ป.6/3']
const SECONDARY_CLASSES = ['ม.1','ม.2','ม.3','ม.4','ม.5','ม.6']

function getLevelLabel(cls: string) {
  if (cls.startsWith('ป.')) return `ระดับชั้น ${cls.split('/')[0]}`
  return `ระดับชั้น ${cls}`
}

function getUniqueLevels(classes: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const c of classes) {
    const lv = getLevelLabel(c)
    if (!seen.has(lv)) { seen.add(lv); result.push(lv) }
  }
  return result
}

function getGradeKey(cls: string): string {
  if (cls.startsWith('ป.')) return cls.split('/')[0]
  return cls
}

function formatThaiDate(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00')
  return d.toLocaleDateString('th-TH', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
}

function getViewFilterLabel(filter: ViewFilter): string {
  if (filter === 'all') return 'ทั้งโรงเรียน'
  if (filter.startsWith('grade:')) return `ระดับชั้น ${filter.slice(6)}`
  if (filter.startsWith('class:')) return `ห้อง ${filter.slice(6)}`
  return 'ทั้งโรงเรียน'
}

export default function StudentsPage() {
  const today = new Date().toISOString().split('T')[0]
  const dropdownRef = useRef<HTMLDivElement>(null)
  const listLevelDropdownRef = useRef<HTMLDivElement>(null)

  const [selectedDate, setSelectedDate] = useState(today)
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('all')
  const [viewFilter, setViewFilter] = useState<ViewFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedListLevel, setSelectedListLevel] = useState<string>('')
  const [isListLevelOpen, setIsListLevelOpen] = useState(false)
  const [attendanceMap, setAttendanceMap] = useState<Record<string, Record<number, AttendanceStatus>>>({})
  const [loadingClasses, setLoadingClasses] = useState<Set<string>>(new Set())
  const [isClassDropdownOpen, setIsClassDropdownOpen] = useState(false)

  const allClasses = Object.keys(classData)

  const filteredByLevel = useMemo(() => {
    if (levelFilter === 'primary') return allClasses.filter(c => PRIMARY_CLASSES.includes(c))
    if (levelFilter === 'secondary') return allClasses.filter(c => SECONDARY_CLASSES.includes(c))
    return allClasses
  }, [levelFilter, allClasses])

  const availableGrades = useMemo(() => {
    const grades = new Set(filteredByLevel.map(getGradeKey))
    return Array.from(grades).sort((a, b) => {
      const aNum = parseInt(a.replace(/[^\d]/g, '')) || 0
      const bNum = parseInt(b.replace(/[^\d]/g, '')) || 0
      const aIsPrimary = a.startsWith('ป.')
      const bIsPrimary = b.startsWith('ป.')
      if (aIsPrimary !== bIsPrimary) return aIsPrimary ? -1 : 1
      return aNum - bNum
    })
  }, [filteredByLevel])

  const visibleClasses = useMemo(() => {
    if (viewFilter === 'all') return filteredByLevel
    if (viewFilter.startsWith('grade:')) {
      const grade = viewFilter.slice(6)
      return filteredByLevel.filter(c => getGradeKey(c) === grade)
    }
    if (viewFilter.startsWith('class:')) {
      const cls = viewFilter.slice(6)
      return filteredByLevel.filter(c => c === cls)
    }
    return filteredByLevel
  }, [filteredByLevel, viewFilter])

  const visibleClassesKey = visibleClasses.join(',')

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsClassDropdownOpen(false)
      }
      if (listLevelDropdownRef.current && !listLevelDropdownRef.current.contains(e.target as Node)) {
        setIsListLevelOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    if (visibleClasses.length === 0) return

    const fetchAll = async () => {
      setLoadingClasses(new Set(visibleClasses))

      const fetched: Record<string, Record<number, AttendanceStatus>> = {}

      await Promise.all(visibleClasses.map(async (cls) => {
        const id = `${cls.replace(/\//g, '_')}_${selectedDate}`
        try {
          const snap = await getDoc(doc(db, 'attendance', id))
          if (snap.exists()) {
            fetched[cls] = snap.data().records as Record<number, AttendanceStatus>
          } else {
            const def: Record<number, AttendanceStatus> = {}
            classData[cls].forEach(s => { def[s.id] = 'unknown' })
            fetched[cls] = def
          }
        } catch {
          const def: Record<number, AttendanceStatus> = {}
          classData[cls].forEach(s => { def[s.id] = 'unknown' })
          fetched[cls] = def
        }
      }))

      setAttendanceMap(prev => {
        const next = { ...prev }
        visibleClasses.forEach(cls => { next[cls] = fetched[cls] })
        return next
      })
      setLoadingClasses(new Set())
    }

    fetchAll()
  }, [selectedDate, visibleClassesKey])

  const uniqueLevels = getUniqueLevels(visibleClasses)

  useEffect(() => {
    if (uniqueLevels.length === 0) {
      setSelectedListLevel('')
      return
    }
    if (!selectedListLevel || !uniqueLevels.includes(selectedListLevel)) {
      setSelectedListLevel(uniqueLevels[0])
    }
  }, [uniqueLevels.join(','), selectedListLevel])

  const totalStudents = visibleClasses.reduce((sum, c) => sum + classData[c].length, 0)

  const countStatus = (status: AttendanceStatus) =>
    visibleClasses.reduce((sum, cls) => {
      const rec = attendanceMap[cls] || {}
      return sum + Object.values(rec).filter(s => s === status).length
    }, 0)

  const presentCount = countStatus('present')
  const lateCount = countStatus('late')
  const leaveCount = countStatus('leave')
  const absentCount = countStatus('absent')
  const unknownCount = countStatus('unknown')

  const donutData = [
    { name: 'มาเรียน', value: presentCount, color: CHART_COLORS.present },
    { name: 'สาย',    value: lateCount,    color: CHART_COLORS.late },
    { name: 'ลา',     value: leaveCount,   color: CHART_COLORS.leave },
    { name: 'ขาด',   value: absentCount,  color: CHART_COLORS.absent },
    { name: 'ยังไม่เช็ค', value: unknownCount, color: CHART_COLORS.unknown },
  ].filter(d => d.value > 0)

  const barData = visibleClasses.map(cls => {
    const rec = attendanceMap[cls] || {}
    const present = Object.values(rec).filter(s => s === 'present').length
    const late = Object.values(rec).filter(s => s === 'late').length
    const leave = Object.values(rec).filter(s => s === 'leave').length
    const absent = Object.values(rec).filter(s => s === 'absent').length
    return { name: cls, มาเรียน: present, สาย: late, ลา: leave, ขาด: absent }
  })

  const isLoading = loadingClasses.size > 0
  const isToday = selectedDate === today
  const filterLabel = getViewFilterLabel(viewFilter)

  const classesInSelectedLevel = selectedListLevel
    ? visibleClasses.filter(c => getLevelLabel(c) === selectedListLevel)
    : []

  const getLevelStats = (level: string) => {
    const classes = visibleClasses.filter(c => getLevelLabel(c) === level)
    const studentCount = classes.reduce((sum, cls) => sum + classData[cls].length, 0)
    return { classes, studentCount, roomCount: classes.length }
  }

  const filteredStudents = (cls: string) => {
    const students = classData[cls] || []
    if (!searchQuery.trim()) return students
    return students.filter(s =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }

  const handleLevelFilterChange = (key: LevelFilter) => {
    setLevelFilter(key)
    setViewFilter('all')
  }

  const handleViewFilterSelect = (filter: ViewFilter) => {
    setViewFilter(filter)
    setIsClassDropdownOpen(false)
  }

  const gradesInFilter = availableGrades.map(grade => {
    const classes = filteredByLevel.filter(c => getGradeKey(c) === grade)
    const studentCount = classes.reduce((sum, c) => sum + classData[c].length, 0)
    return { grade, classes, studentCount }
  })

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.headerIcon}>
            <Users size={28} color="#007aff" />
          </div>
          <div>
            <h1 className={styles.title}>จัดการนักเรียน</h1>
            <p className={styles.subtitle}>ภาพรวมนักเรียนทั้งโรงเรียน · ป.1/1 ถึง ม.6</p>
          </div>
        </div>

        <div className={styles.headerControls}>
          <div className={styles.controlItem}>
            <Calendar size={16} className={styles.controlIcon} />
            <input
              type="date"
              value={selectedDate}
              max={today}
              onChange={e => setSelectedDate(e.target.value)}
              className={styles.dateInput}
              title="เลือกวันที่"
            />
          </div>

          <div className={styles.classDropdownWrapper} ref={dropdownRef}>
            <div
              className={styles.classDropdownBtn}
              onClick={() => setIsClassDropdownOpen(v => !v)}
            >
              <School size={16} />
              <span>{filterLabel}</span>
              <ChevronDown size={16} style={{ transform: isClassDropdownOpen ? 'rotate(180deg)' : '', transition: 'transform .2s' }} />
            </div>
            {isClassDropdownOpen && (
              <div className={styles.classDropdownMenu}>
                <div
                  className={`${styles.classDropdownOption} ${viewFilter === 'all' ? styles.classDropdownOptionActive : ''}`}
                  onClick={() => handleViewFilterSelect('all')}
                >
                  ทั้งโรงเรียน
                  <span className={styles.classDropdownCount}>({filteredByLevel.length} ห้อง)</span>
                </div>

                <div className={styles.classDropdownSection}>ระดับชั้น</div>
                {gradesInFilter.map(({ grade, classes, studentCount }) => (
                  <div
                    key={grade}
                    className={`${styles.classDropdownOption} ${viewFilter === `grade:${grade}` ? styles.classDropdownOptionActive : ''}`}
                    onClick={() => handleViewFilterSelect(`grade:${grade}`)}
                  >
                    {grade}
                    <span className={styles.classDropdownCount}>({classes.length} ห้อง · {studentCount} คน)</span>
                  </div>
                ))}

                <div className={styles.classDropdownSection}>ห้องเรียน</div>
                {filteredByLevel.map(c => (
                  <div
                    key={c}
                    className={`${styles.classDropdownOption} ${viewFilter === `class:${c}` ? styles.classDropdownOptionActive : ''}`}
                    onClick={() => handleViewFilterSelect(`class:${c}`)}
                  >
                    {c}
                    <span className={styles.classDropdownCount}>({classData[c].length} คน)</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className={styles.levelFilterBar}>
        {LEVEL_FILTERS.map(({ key, label, sub, icon }) => (
          <button
            key={key}
            className={`${styles.levelPill} ${levelFilter === key ? styles.levelPillActive : ''}`}
            onClick={() => handleLevelFilterChange(key)}
          >
            <span className={styles.levelPillIcon}>{icon}</span>
            <span className={styles.levelPillText}>
              <span className={styles.levelPillLabel}>{label}</span>
              <span className={styles.levelPillSub}>{sub}</span>
            </span>
          </button>
        ))}
      </div>

      {availableGrades.length > 1 && viewFilter === 'all' && (
        <div className={styles.gradeFilterBar}>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-light)', marginRight: '0.25rem' }}>ระดับชั้น:</span>
          {availableGrades.map(grade => (
            <button
              key={grade}
              className={styles.gradePill}
              onClick={() => setViewFilter(`grade:${grade}`)}
            >
              {grade}
            </button>
          ))}
        </div>
      )}

      {viewFilter !== 'all' && (
        <div className={styles.filterSummary}>
          กำลังแสดงข้อมูล: <strong>{filterLabel}</strong>
          {' · '}
          {isToday ? 'วันนี้' : formatThaiDate(selectedDate)}
          {' · '}
          {totalStudents} คน · {visibleClasses.length} ห้อง
          <button
            onClick={() => setViewFilter('all')}
            style={{ marginLeft: '0.75rem', background: 'none', border: 'none', color: '#007aff', fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit', fontSize: '0.9rem' }}
          >
            ดูทั้งโรงเรียน
          </button>
        </div>
      )}

      <div className={styles.statsGrid} key={`stats-${levelFilter}-${viewFilter}-${selectedDate}`}>
        {[
          { label: 'นักเรียนทั้งหมด', value: totalStudents, color: '#007AFF', bg: 'rgba(0,122,255,0.1)', icon: <Users size={20} strokeWidth={2} /> },
          { label: 'มาเรียน', value: presentCount, color: CHART_COLORS.present, bg: 'rgba(52,199,89,0.12)', icon: <CheckCircle size={20} strokeWidth={2} /> },
          { label: 'สาย', value: lateCount, color: CHART_COLORS.late, bg: 'rgba(255,159,10,0.12)', icon: <Clock size={20} strokeWidth={2} /> },
          { label: 'ลา', value: leaveCount, color: CHART_COLORS.leave, bg: 'rgba(0,122,255,0.1)', icon: <BookOpen size={20} strokeWidth={2} /> },
          { label: 'ขาด', value: absentCount, color: CHART_COLORS.absent, bg: 'rgba(255,59,48,0.1)', icon: <XCircle size={20} strokeWidth={2} /> },
          { label: 'ยังไม่เช็ค', value: unknownCount, color: CHART_COLORS.unknown, bg: 'rgba(174,174,178,0.12)', icon: <Minus size={20} strokeWidth={2} /> },
        ].map((item, i) => (
          <div key={item.label} className={styles.statCard} style={{ animationDelay: `${i * 0.06}s` }}>
            <div className={styles.statIcon} style={{ background: item.bg, color: item.color }}>
              {item.icon}
            </div>
            <div>
              <div className={styles.statLabel}>{item.label}</div>
              <div className={styles.statValue} style={{ color: item.color }}>
                {item.value} <span className={styles.statUnit}>คน</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.chartsGrid} key={`charts-${levelFilter}-${viewFilter}-${selectedDate}`}>
        <div className={`${styles.chartCard} ${styles.chartCardDonut}`}>
          <div className={styles.chartHeader}>
            <div className={styles.chartIconWrap} style={{ background: 'rgba(52,199,89,0.1)' }}>
              <CheckCircle size={18} color={CHART_COLORS.present} strokeWidth={2.5} />
            </div>
            <div>
              <h3 className={styles.chartTitle}>สัดส่วนการมาเรียน</h3>
              <p className={styles.chartSub}>
                {filterLabel} · {isToday ? 'วันนี้' : selectedDate}
              </p>
            </div>
          </div>
          {isLoading ? (
            <div className={styles.skeletonChart}>
              <div className={styles.skeletonRing} />
            </div>
          ) : donutData.length === 0 ? (
            <div className={styles.emptyChart}>ไม่มีข้อมูลการเช็คชื่อ</div>
          ) : (
            <>
              <div className={styles.donutWrap}>
                <ResponsiveContainer width="100%" height={210}>
                  <PieChart>
                    <Pie
                      data={donutData}
                      cx="50%" cy="50%"
                      innerRadius={68} outerRadius={92}
                      paddingAngle={3}
                      cornerRadius={6}
                      dataKey="value"
                      startAngle={90} endAngle={-270}
                      animationBegin={0}
                      animationDuration={900}
                      animationEasing="ease-out"
                      stroke="rgba(255,255,255,0.8)"
                      strokeWidth={2}
                    >
                      {donutData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip content={<DonutTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className={styles.donutCenter}>
                  <span className={styles.donutNum}>{totalStudents}</span>
                  <span className={styles.donutLbl}>ทั้งหมด</span>
                </div>
              </div>
              <div className={styles.legendGrid}>
                {donutData.map((d, i) => (
                  <div key={d.name} className={styles.legendItem} style={{ animationDelay: `${0.3 + i * 0.07}s` }}>
                    <span className={styles.legendDot} style={{ background: d.color }} />
                    <div className={styles.legendText}>
                      <span className={styles.legendName}>{d.name}</span>
                      <span className={styles.legendVal}>{d.value}</span>
                    </div>
                    <span className={styles.legendPct}>
                      {totalStudents > 0 ? Math.round((d.value / totalStudents) * 100) : 0}%
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        <div className={`${styles.chartCardWide} ${styles.chartCardBar}`}>
          <div className={styles.chartHeader}>
            <div className={styles.chartIconWrap} style={{ background: 'rgba(0,122,255,0.08)' }}>
              <BarChart3 size={18} color="#007AFF" strokeWidth={2.5} />
            </div>
            <div className={styles.chartHeaderText}>
              <h3 className={styles.chartTitle}>
                {viewFilter.startsWith('class:') ? 'สรุปการมาเรียน' : 'การมาเรียนแต่ละห้อง'}
              </h3>
              <p className={styles.chartSub}>
                {filterLabel} · {isToday ? 'วันนี้' : selectedDate}
              </p>
            </div>
            <div className={styles.chartLegendInline}>
              {[
                { label: 'มา', color: CHART_COLORS.present },
                { label: 'สาย', color: CHART_COLORS.late },
                { label: 'ลา', color: CHART_COLORS.leave },
                { label: 'ขาด', color: CHART_COLORS.absent },
              ].map(l => (
                <span key={l.label} className={styles.inlineLegendItem}>
                  <span className={styles.inlineLegendDot} style={{ background: l.color }} />
                  {l.label}
                </span>
              ))}
            </div>
          </div>
          {isLoading ? (
            <div className={styles.skeletonChart}>
              <div className={styles.skeletonBars} />
            </div>
          ) : barData.length === 0 ? (
            <div className={styles.emptyChart}>ไม่มีห้องเรียนในตัวกรองนี้</div>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={barData}
                margin={{ top: 8, right: 8, left: -24, bottom: visibleClasses.length > 6 ? 48 : 12 }}
                barCategoryGap="18%"
              >
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="rgba(0,0,0,0.04)" />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#8E8E93', fontWeight: 500 }}
                  axisLine={false}
                  tickLine={false}
                  angle={visibleClasses.length > 5 ? -40 : 0}
                  textAnchor={visibleClasses.length > 5 ? 'end' : 'middle'}
                  dy={visibleClasses.length > 5 ? 4 : 0}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#C7C7CC' }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(0,122,255,0.04)', radius: 8 }} />
                <Bar dataKey="มาเรียน" stackId="att" fill={CHART_COLORS.present} radius={[0, 0, 0, 0]} maxBarSize={36} animationDuration={900} animationEasing="ease-out" />
                <Bar dataKey="สาย" stackId="att" fill={CHART_COLORS.late} maxBarSize={36} animationDuration={900} animationEasing="ease-out" />
                <Bar dataKey="ลา" stackId="att" fill={CHART_COLORS.leave} maxBarSize={36} animationDuration={900} animationEasing="ease-out" />
                <Bar dataKey="ขาด" stackId="att" fill={CHART_COLORS.absent} radius={[6, 6, 0, 0]} maxBarSize={36} animationDuration={900} animationEasing="ease-out" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className={styles.searchBar}>
        <Search size={18} className={styles.searchIcon} />
        <input
          type="text"
          placeholder="ค้นหาชื่อนักเรียน..."
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className={styles.searchInput}
        />
        {searchQuery && (
          <button className={styles.searchClear} onClick={() => setSearchQuery('')}>×</button>
        )}
      </div>

      <div className={styles.studentSection}>
        <div className={styles.sectionHeader}>
          <TrendingUp size={20} color="#007aff" />
          <h2 className={styles.sectionTitle}>รายชื่อนักเรียนทั้งหมด</h2>
          <span className={styles.sectionBadge}>{totalStudents} คน</span>
        </div>

        {uniqueLevels.length === 0 ? (
          <div className={styles.emptyChart}>ไม่พบนักเรียนในตัวกรองนี้</div>
        ) : (
          <>
            <div className={styles.listLevelSelector} ref={listLevelDropdownRef}>
              <button
                type="button"
                className={styles.listLevelBtn}
                onClick={() => setIsListLevelOpen(v => !v)}
              >
                <List size={18} color="#007aff" />
                <div className={styles.listLevelBtnText}>
                  <span className={styles.listLevelBtnLabel}>เลือกระดับชั้น</span>
                  <span className={styles.listLevelBtnValue}>
                    {selectedListLevel || '-- เลือกระดับชั้น --'}
                    {selectedListLevel && (() => {
                      const { studentCount, roomCount } = getLevelStats(selectedListLevel)
                      return ` · ${studentCount} คน · ${roomCount} ห้อง`
                    })()}
                  </span>
                </div>
                <ChevronDown
                  size={18}
                  style={{ transform: isListLevelOpen ? 'rotate(180deg)' : '', transition: 'transform .2s', flexShrink: 0 }}
                />
              </button>

              {isListLevelOpen && (
                <div className={styles.listLevelPopup}>
                  {uniqueLevels.map(level => {
                    const { studentCount, roomCount } = getLevelStats(level)
                    const isActive = level === selectedListLevel
                    return (
                      <button
                        key={level}
                        type="button"
                        className={`${styles.listLevelOption} ${isActive ? styles.listLevelOptionActive : ''}`}
                        onClick={() => {
                          setSelectedListLevel(level)
                          setIsListLevelOpen(false)
                        }}
                      >
                        <School size={16} color={isActive ? '#007aff' : '#94a3b8'} />
                        <span className={styles.listLevelOptionTitle}>{level}</span>
                        <span className={styles.listLevelOptionMeta}>{studentCount} คน · {roomCount} ห้อง</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {selectedListLevel && (
              <div className={styles.classesInLevel} key={selectedListLevel}>
                {classesInSelectedLevel.map((cls, idx) => {
                  const students = filteredStudents(cls)
                  if (searchQuery && students.length === 0) return null

                  const rec = attendanceMap[cls] || {}
                  const clsPresent = Object.values(rec).filter(s => s === 'present').length
                  const clsTotal = classData[cls].length
                  const pct = clsTotal > 0 ? Math.round((clsPresent / clsTotal) * 100) : 0

                  return (
                    <div key={cls} className={styles.classBlock} style={{ animationDelay: `${idx * 0.08}s` }}>
                      <div className={styles.classBlockHeader}>
                        <div className={styles.classBlockLeft}>
                          <span className={styles.classBadge}>{cls}</span>
                          <span className={styles.classStudentCount}>{classData[cls].length} คน</span>
                        </div>
                        <div className={styles.classProgressWrap}>
                          <span className={styles.classProgressLabel}>มาเรียน {pct}%</span>
                          <div className={styles.classProgressBar}>
                            <div
                              className={styles.classProgressFill}
                              style={{ width: `${pct}%`, background: pct >= 80 ? '#16a34a' : pct >= 50 ? '#d97706' : '#dc2626' }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className={styles.studentTable}>
                        <div className={styles.studentTableHeader}>
                          <span>ลำดับ</span>
                          <span>ชื่อ-สกุล</span>
                          <span>สถานะ</span>
                        </div>
                        {students.length === 0 ? (
                          <div className={styles.emptyChart} style={{ padding: '1.5rem' }}>ไม่พบนักเรียนที่ค้นหาในห้องนี้</div>
                        ) : (
                          students.map(student => {
                            const status: AttendanceStatus = (rec[student.id] as AttendanceStatus) || 'unknown'
                            const cfg = STATUS_CONFIG[status]
                            return (
                              <div key={student.id} className={styles.studentRow}>
                                <span className={styles.studentNum}>{student.id}</span>
                                <span className={styles.studentName}>{student.name}</span>
                                <span
                                  className={styles.statusBadge}
                                  style={{ color: cfg.color, background: cfg.bg }}
                                >
                                  {cfg.icon}
                                  {cfg.label}
                                </span>
                              </div>
                            )
                          })
                        )}
                      </div>
                    </div>
                  )
                })}

                {searchQuery && classesInSelectedLevel.every(cls => filteredStudents(cls).length === 0) && (
                  <div className={styles.emptyChart}>ไม่พบนักเรียน &quot;{searchQuery}&quot; ใน{selectedListLevel}</div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
