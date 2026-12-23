"use client"

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Minus, Plus, RotateCcw } from "lucide-react"
import { INDIA_STATES } from "@/components/indiaMapPaths"

// ============================================================
// SINGLE PROJECT STATES DATASET
// ============================================================

export const PROJECTS = [
  { id: "rajasthan", stateId: "Rajasthan", city: "Rajasthan", value: "", type: "wind", lat: 26.9124, lng: 75.7873, side: "left" },
  { id: "gujarat", stateId: "Gujarat", city: "Gujarat", value: "", type: "wind", lat: 23.2230, lng: 72.6500, side: "left" },
  { id: "maharashtra", stateId: "Maharashtra", city: "Maharashtra", value: "", type: "wind", lat: 19.0760, lng: 72.8777, side: "left" },
  { id: "madhya-pradesh", stateId: "Madhya-Pradesh", city: "Madhya Pradesh", value: "", type: "wind", lat: 23.2599, lng: 77.4126, side: "right" },
  { id: "andhra-pradesh", stateId: "Andhra-Pradesh", city: "Andhra Pradesh", value: "", type: "wind", lat: 16.5412, lng: 80.5154, side: "right" },
  { id: "karnataka", stateId: "Karnataka", city: "Karnataka", value: "", type: "wind", lat: 12.9716, lng: 77.5946, side: "right" },
  // Tamil Nadu wind sites (matching Projects.jsx capacities)
  { id: "karur", stateId: "Tamil-Nadu", city: "Karur", value: "49.5 MW", type: "wind", lat: 10.9601, lng: 78.0766, pinOffset: { dx: -16, dy: -10 }, isSite: true, side: "bottom" },
  { id: "trichy", stateId: "Tamil-Nadu", city: "Trichy", value: "56.1 MW", type: "wind", lat: 10.7905, lng: 78.7047, pinOffset: { dx: 12, dy: 4 }, isSite: true, side: "bottom" },
  { id: "navaladi", stateId: "Tamil-Nadu", city: "Navaladi", value: "52.8 MW", type: "wind", lat: 8.2579, lng: 77.8287, pinOffset: { dx: -6, dy: -12 }, isSite: true, side: "bottom" },
]

// ============================================================
// TIGHT INDIA MAP PROJECTION (eliminates wasted whitespace)
// Actual India geometry bounds: x 20..1020, y 20..1088
// ============================================================

const INDIA_MAP = {
  lonScale: 0.9271838545667874,
  minX: 63.14173254697088,
  minY: -37.07695799999999,
  scale: 36.826393046473875,
  padding: 20,
}

const FULL_VIEW = { x: 8, y: 10, w: 1024, h: 1088 }
const ASPECT = FULL_VIEW.w / FULL_VIEW.h
const MIN_ZOOM_WIDTH = 340
const MAX_ZOOM_WIDTH = FULL_VIEW.w
const PAN_MARGIN = 60

const LABEL_OFFSETS = {
  Gujarat: { dx: -44, dy: 34, label: "Gujarat" },
  Maharashtra: { dx: 16, dy: 14, label: "Maharashtra" },
  Karnataka: { dx: -14, dy: -66, label: "Karnataka" },
  "Andhra-Pradesh": { dx: -50, dy: 55, label: "Andhra Pradesh" },
  "Madhya-Pradesh": { dx: 28, dy: -26, label: "Madhya Pradesh" },
  Rajasthan: { dx: -52, dy: 14, label: "Rajasthan" },
  "Tamil-Nadu": { dx: 118, dy: 18, label: "Tamil Nadu" },
}

const SITE_LABEL_OFFSETS = {
  karur: { dx: -16, dy: 0, anchor: "end" },
  trichy: { dx: 16, dy: 0, anchor: "start" },
  navaladi: { dx: 16, dy: 2, anchor: "start" },
}

const NETWORK_LINKS = [
  ["rajasthan", "gujarat"],
  ["rajasthan", "madhya-pradesh"],
  ["gujarat", "madhya-pradesh"],
  ["gujarat", "maharashtra"],
  ["madhya-pradesh", "maharashtra"],
  ["madhya-pradesh", "andhra-pradesh"],
  ["maharashtra", "karnataka"],
  ["maharashtra", "andhra-pradesh"],
  ["karnataka", "andhra-pradesh"],
  ["karnataka", "karur"],
  ["andhra-pradesh", "trichy"],
  ["karur", "trichy"],
  ["trichy", "navaladi"],
  ["karur", "navaladi"],
]

const STATE_BY_ID = new Map(INDIA_STATES.map((s) => [s.id, s]))

function projectToSvgCoords(project) {
  return {
    svgX: (project.lng * INDIA_MAP.lonScale - INDIA_MAP.minX) * INDIA_MAP.scale + INDIA_MAP.padding,
    svgY: (-project.lat - INDIA_MAP.minY) * INDIA_MAP.scale + INDIA_MAP.padding,
  }
}

function getArcPath(a, b, curve = 0.15) {
  const mx = (a.svgX + b.svgX) / 2
  const my = (a.svgY + b.svgY) / 2
  const dx = b.svgX - a.svgX
  const dy = b.svgY - a.svgY
  return `M ${a.svgX.toFixed(1)} ${a.svgY.toFixed(1)} Q ${(mx - dy * curve).toFixed(1)} ${(my + dx * curve).toFixed(1)} ${b.svgX.toFixed(1)} ${b.svgY.toFixed(1)}`
}

function clampViewBox(vb) {
  const w = Math.max(MIN_ZOOM_WIDTH, Math.min(MAX_ZOOM_WIDTH, vb.w))
  const h = w / ASPECT
  return {
    x: Math.max(FULL_VIEW.x - PAN_MARGIN, Math.min(FULL_VIEW.x + FULL_VIEW.w - w + PAN_MARGIN, vb.x)),
    y: Math.max(FULL_VIEW.y - PAN_MARGIN, Math.min(FULL_VIEW.y + FULL_VIEW.h - h + PAN_MARGIN, vb.y)),
    w,
    h,
  }
}

function computeFocusView(bbox, paddingRatio = 0.65, minWidth = 430) {
  const cx = bbox.x + bbox.width / 2
  const cy = bbox.y + bbox.height / 2
  let w = bbox.width * (1 + paddingRatio * 2)
  let h = bbox.height * (1 + paddingRatio * 2)
  if (w / h > ASPECT) h = w / ASPECT
  else w = h * ASPECT
  w = Math.max(minWidth, Math.min(FULL_VIEW.w, w))
  h = w / ASPECT
  return clampViewBox({ x: cx - w / 2, y: cy - h / 2, w, h })
}

// ============================================================
// ICONS
// ============================================================

function WindIcon({ className = "w-7 h-7", spinning = false, light = false }) {
  const towerColor = light ? "#FFFFFF" : "#334155"
  const bladeColor = light ? "#FFFFFF" : "#0F172A"
  const hubColor = light ? "#E0F2FE" : "#15803D"
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
      <line x1="15" y1="43" x2="33" y2="43" stroke={towerColor} strokeWidth="2.4" strokeLinecap="round" opacity="0.65" />
      <polygon points="21.5,43 22.8,19.5 25.2,19.5 26.5,43" fill={towerColor} />
      <g transform="translate(24, 19.5)">
        <g
          className={spinning ? "animate-[spin_1.6s_linear_infinite]" : "animate-[spin_6s_linear_infinite]"}
          style={{ transformOrigin: "0px 0px" }}
        >
          <path d="M0,0 C-1.7,-7.5 -0.4,-15 0.1,-15 C0.6,-15 1.9,-7.5 0,0 Z" fill={bladeColor} />
          <path d="M0,0 C7.2,1.9 13.2,7.1 12.9,7.5 C12.6,8 6,4.9 0,0 Z" fill={bladeColor} />
          <path d="M0,0 C-6.2,4.9 -12.6,8 -12.9,7.5 C-13.2,7.1 -7.2,1.9 0,0 Z" fill={bladeColor} />
        </g>
        <circle cx="0" cy="0" r="2.7" fill={hubColor} stroke={bladeColor} strokeWidth="1" />
      </g>
    </svg>
  )
}

// ============================================================
// SLEEK SIDE STATE CARD
// ============================================================

function StateCard({ project, isHovered, isSelected, onHover, onLeave, onClick }) {
  const isActive = isHovered || isSelected
  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.03, y: -2 }}
      whileTap={{ scale: 0.98 }}
      aria-pressed={isSelected}
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
      onFocus={onHover}
      onBlur={onLeave}
      onClick={onClick}
      className={`group relative flex w-full cursor-pointer items-center gap-3 overflow-hidden rounded-2xl border px-3.5 py-3.5 text-left transition-all duration-200 sm:px-4 sm:py-4 ${
        isSelected
          ? "border-transparent bg-gradient-to-r from-[#3AB257] to-[#329ACD] text-white shadow-[0_12px_28px_-10px_rgba(58,178,87,0.45)]"
          : isHovered
          ? "border-[#3AB257] bg-[#ECF8EF] text-[#293E52] shadow-[0_8px_22px_-10px_rgba(41,62,82,0.22)]"
          : "border-[#CBD9E2] bg-white text-[#293E52] shadow-sm hover:border-[#329ACD]"
      }`}
    >
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors ${
          isSelected
            ? "bg-white/25"
            : isHovered
            ? "bg-white"
            : "bg-[#F1F6FA]"
        }`}
      >
        <WindIcon className="h-7 w-7" spinning={isActive} light={isSelected} />
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold leading-snug sm:text-[15px]">
          {project.city}
        </p>
        {project.value && (
          <p className={`text-xs font-extrabold ${isSelected ? "text-white/95" : "text-[#15803D]"}`}>
            {project.value}
          </p>
        )}
      </div>

      <span
        className={`h-2.5 w-2.5 shrink-0 rounded-full transition-all ${
          isSelected
            ? "bg-white shadow-[0_0_8px_#ffffff]"
            : isHovered
            ? "bg-[#3AB257]"
            : "bg-[#3AB257]/60"
        }`}
      />
    </motion.button>
  )
}

// ============================================================
// SINGLE FULL-WIDTH HIGH-CONTRAST INTERACTIVE INDIA MAP
// ============================================================

export default function InteractiveProjectsMap({ title = "Projects" }) {
  const uid = useId().replace(/:/g, "")
  const [hoveredProjectId, setHoveredProjectId] = useState(null)
  const [hoveredStateId, setHoveredStateId] = useState(null)
  const [selectedId, setSelectedId] = useState(null)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [isDragging, setIsDragging] = useState(false)
  const [tooltip, setTooltip] = useState({ visible: false, x: 0, y: 0, maxW: 800, label: "", value: "", active: false })

  const stageRef = useRef(null)
  const svgRef = useRef(null)
  const viewRef = useRef(FULL_VIEW)
  const rafRef = useRef(null)
  const dragRef = useRef({ active: false, startX: 0, startY: 0, startView: FULL_VIEW, moved: false })

  const projects = useMemo(
    () =>
      PROJECTS.map((p) => {
        const coords = projectToSvgCoords(p)
        const off = p.pinOffset || { dx: 0, dy: 0 }
        return {
          ...p,
          stateMeta: STATE_BY_ID.get(p.stateId),
          svgX: coords.svgX + off.dx,
          svgY: coords.svgY + off.dy,
        }
      }),
    []
  )

  const leftProjects = useMemo(() => projects.filter((p) => p.side === "left"), [projects])
  const rightProjects = useMemo(() => projects.filter((p) => p.side === "right"), [projects])
  const bottomProjects = useMemo(() => projects.filter((p) => p.side === "bottom"), [projects])

  const projectById = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])
  const projectsByState = useMemo(() => {
    const map = new Map()
    for (const p of projects) {
      const list = map.get(p.stateId) || []
      list.push(p)
      map.set(p.stateId, list)
    }
    return map
  }, [projects])

  const activeStateIds = useMemo(() => Array.from(projectsByState.keys()), [projectsByState])

  const arcs = useMemo(() => {
    const out = []
    NETWORK_LINKS.forEach(([a, b], i) => {
      const from = projectById.get(a)
      const to = projectById.get(b)
      if (!from || !to) return
      out.push({ key: `${a}-${b}`, fromId: a, toId: b, d: getArcPath(from, to, i % 2 === 0 ? 0.16 : -0.14) })
    })
    return out
  }, [projectById])

  const selectedProject = selectedId ? projectById.get(selectedId) || null : null
  const focusedProjectId = hoveredProjectId || (selectedProject ? selectedProject.id : null)
  const focusedStateId =
    hoveredStateId ||
    (hoveredProjectId ? projectById.get(hoveredProjectId)?.stateId : null) ||
    selectedProject?.stateId ||
    (selectedId && projectsByState.has(selectedId) ? selectedId : null)

  const hasProjectFocus = Boolean(focusedProjectId || (focusedStateId && projectsByState.has(focusedStateId)))
  const showTnSiteLabels =
    zoomLevel >= 1.55 ||
    focusedStateId === "Tamil-Nadu" ||
    Boolean(focusedProjectId && projectById.get(focusedProjectId)?.isSite)

  const connectedProjectIds = useMemo(() => {
    const set = new Set()
    if (!focusedProjectId) return set
    set.add(focusedProjectId)
    for (const [a, b] of NETWORK_LINKS) {
      if (a === focusedProjectId) set.add(b)
      if (b === focusedProjectId) set.add(a)
    }
    return set
  }, [focusedProjectId])

  const connectedStateIds = useMemo(() => {
    const set = new Set()
    if (focusedStateId && projectsByState.has(focusedStateId)) set.add(focusedStateId)
    for (const pid of connectedProjectIds) {
      const p = projectById.get(pid)
      if (p) set.add(p.stateId)
    }
    return set
  }, [connectedProjectIds, focusedStateId, projectById, projectsByState])

  const topStates = useMemo(
    () =>
      INDIA_STATES.filter((s) => projectsByState.has(s.id) || s.id === hoveredStateId).sort((a, b) =>
        a.id === focusedStateId ? 1 : b.id === focusedStateId ? -1 : 0
      ),
    [focusedStateId, hoveredStateId, projectsByState]
  )

  const animateTo = useCallback((target, duration = 520) => {
    const nextTarget = clampViewBox(target)
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    const start = { ...viewRef.current }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

    if (reduced || duration <= 0) {
      viewRef.current = nextTarget
      svgRef.current?.setAttribute("viewBox", `${nextTarget.x} ${nextTarget.y} ${nextTarget.w} ${nextTarget.h}`)
      setZoomLevel(Number((FULL_VIEW.w / nextTarget.w).toFixed(2)))
      return
    }

    const t0 = performance.now()
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration)
      const e = 1 - Math.pow(1 - p, 3)
      const v = {
        x: start.x + (nextTarget.x - start.x) * e,
        y: start.y + (nextTarget.y - start.y) * e,
        w: start.w + (nextTarget.w - start.w) * e,
        h: start.h + (nextTarget.h - start.h) * e,
      }
      viewRef.current = v
      svgRef.current?.setAttribute("viewBox", `${v.x.toFixed(2)} ${v.y.toFixed(2)} ${v.w.toFixed(2)} ${v.h.toFixed(2)}`)
      if (p < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        rafRef.current = null
        setZoomLevel(Number((FULL_VIEW.w / nextTarget.w).toFixed(2)))
      }
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [])

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current) }, [])

  const resetView = useCallback(() => {
    setSelectedId(null)
    setHoveredProjectId(null)
    setHoveredStateId(null)
    animateTo(FULL_VIEW, 480)
  }, [animateTo])

  const toggleProject = useCallback(
    (project) => {
      if (selectedId === project.id) {
        setSelectedId(null)
        animateTo(FULL_VIEW, 500)
        return
      }
      const meta = STATE_BY_ID.get(project.stateId)
      if (!meta) return
      setSelectedId(project.id)
      animateTo(
        computeFocusView(meta.bbox, project.isSite ? 0.45 : 0.65, project.isSite ? 340 : 430),
        560
      )
    },
    [animateTo, selectedId]
  )

  const toggleState = useCallback(
    (stateId) => {
      const stateProjects = projectsByState.get(stateId)
      if (!stateProjects?.length) return
      if (stateProjects.length === 1) {
        toggleProject(stateProjects[0])
        return
      }
      if (selectedId === stateId) {
        setSelectedId(null)
        animateTo(FULL_VIEW, 500)
        return
      }
      const meta = STATE_BY_ID.get(stateId)
      if (!meta) return
      setSelectedId(stateId)
      animateTo(computeFocusView(meta.bbox, 0.45, 340), 560)
    },
    [animateTo, projectsByState, selectedId, toggleProject]
  )

  const zoomBy = useCallback(
    (factor) => {
      const cur = viewRef.current
      const nextW = Math.max(MIN_ZOOM_WIDTH, Math.min(MAX_ZOOM_WIDTH, cur.w / factor))
      const nextH = nextW / ASPECT
      animateTo({
        x: cur.x + (cur.w - nextW) / 2,
        y: cur.y + (cur.h - nextH) / 2,
        w: nextW,
        h: nextH,
      }, 300)
    },
    [animateTo]
  )

  const handlePointerDown = (e) => {
    dragRef.current.moved = false
    if (e.button !== 0 || zoomLevel <= 1.05) return
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startView: { ...viewRef.current },
      moved: false,
    }
    setIsDragging(true)
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
  }

  const handlePointerMove = (e) => {
    if (stageRef.current) {
      const rect = stageRef.current.getBoundingClientRect()
      setTooltip((prev) =>
        prev.visible ? { ...prev, x: e.clientX - rect.left, y: e.clientY - rect.top, maxW: rect.width } : prev
      )
    }
    if (!dragRef.current.active || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const dx = e.clientX - dragRef.current.startX
    const dy = e.clientY - dragRef.current.startY
    if (Math.hypot(dx, dy) > 4) dragRef.current.moved = true
    const { startView } = dragRef.current
    const v = clampViewBox({
      x: startView.x - dx * (startView.w / rect.width),
      y: startView.y - dy * (startView.h / rect.height),
      w: startView.w,
      h: startView.h,
    })
    viewRef.current = v
    svgRef.current.setAttribute("viewBox", `${v.x.toFixed(2)} ${v.y.toFixed(2)} ${v.w.toFixed(2)} ${v.h.toFixed(2)}`)
  }

  const handlePointerUp = () => {
    if (!dragRef.current.active) return
    dragRef.current.active = false
    setIsDragging(false)
  }

  const handleEnterState = (e, stateObj) => {
    const stateProjects = projectsByState.get(stateObj.id)
    setHoveredStateId(stateObj.id)
    setHoveredProjectId(stateProjects?.length === 1 ? stateProjects[0].id : null)
    const rect = stageRef.current?.getBoundingClientRect()
    const isMulti = stateProjects && stateProjects.length > 1
    setTooltip({
      visible: true,
      x: rect ? e.clientX - rect.left : 0,
      y: rect ? e.clientY - rect.top : 0,
      maxW: rect ? rect.width : 800,
      label: isMulti ? `${stateObj.name} (${stateProjects.length} sites)` : stateProjects?.[0]?.city || stateObj.name,
      value: isMulti ? "" : stateProjects?.[0]?.value || "",
      active: Boolean(stateProjects?.length),
    })
  }

  const handleEnterProject = (e, project) => {
    setHoveredProjectId(project.id)
    setHoveredStateId(project.stateId)
    const rect = stageRef.current?.getBoundingClientRect()
    setTooltip({
      visible: true,
      x: rect ? e.clientX - rect.left : 0,
      y: rect ? e.clientY - rect.top : 0,
      maxW: rect ? rect.width : 800,
      label: project.city,
      value: project.value || "",
      active: true,
    })
  }

  const handleLeave = () => {
    setHoveredProjectId(null)
    setHoveredStateId(null)
    setTooltip((prev) => ({ ...prev, visible: false }))
  }

  const handleDoubleClick = (e) => {
    if (e.target.closest("[data-map-control]")) return
    if (zoomLevel > 1.25) {
      resetView()
    } else if (svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect()
      const cur = viewRef.current
      const ptX = cur.x + ((e.clientX - rect.left) / rect.width) * cur.w
      const ptY = cur.y + ((e.clientY - rect.top) / rect.height) * cur.h
      const nextW = Math.max(MIN_ZOOM_WIDTH, cur.w / 1.75)
      const nextH = nextW / ASPECT
      animateTo({ x: ptX - nextW / 2, y: ptY - nextH / 2, w: nextW, h: nextH })
    }
  }

  const markerScale = Math.max(0.58, Math.min(1.05, 1 / Math.pow(zoomLevel, 0.45)))
  const tooltipLeft = tooltip.x + 190 > tooltip.maxW ? Math.max(12, tooltip.x - 175) : Math.max(12, tooltip.x + 14)
  const tooltipTop = Math.max(tooltip.y - 46, 12)
  const isZoomed = zoomLevel > 1.05 || selectedId !== null

  return (
    <section className="w-full !mt-12 pb-6 sm:pb-12">
      <div className="relative overflow-hidden rounded-3xl border border-[#CBD9E2] bg-gradient-to-br from-[#F4F9FC] via-white to-[#EEF7F1] p-4 shadow-[0_18px_50px_-24px_rgba(41,62,82,0.22)] sm:p-6 lg:p-8">
        {/* Soft airy ambient glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-1/2 h-80 w-80 -translate-y-1/2 rounded-full bg-[#329ACD]/8 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 top-1/3 h-80 w-80 rounded-full bg-[#3AB257]/8 blur-3xl"
        />

        {/* Minimal Header */}
        <div className="relative z-10 mb-4 flex items-center justify-between border-b border-[#DCE6EC] pb-3 sm:mb-5">
          <h3 className="text-xl font-bold tracking-tight text-[#293E52] sm:text-2xl">
            {title}
          </h3>
          {isZoomed && (
            <button
              type="button"
              onClick={resetView}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#CBD9E2] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#293E52] shadow-xs transition-all hover:border-[#3AB257] hover:bg-[#ECF8EF] hover:text-[#15803D]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>

        {/* Full-Width Stage: Left Cards | HUGE India Map | Right Cards */}
        <div className="relative z-10 grid grid-cols-1 items-center gap-4 lg:grid-cols-[200px_minmax(0,1fr)_200px] xl:grid-cols-[230px_minmax(0,1fr)_230px] xl:gap-6">
          {/* LEFT STATE CARDS (Desktop) */}
          <div className="hidden flex-col gap-5 lg:flex">
            {leftProjects.map((project) => (
              <StateCard
                key={project.id}
                project={project}
                isHovered={hoveredProjectId === project.id}
                isSelected={selectedId === project.id}
                onHover={() => {
                  setHoveredProjectId(project.id)
                  setHoveredStateId(project.stateId)
                }}
                onLeave={handleLeave}
                onClick={() => toggleProject(project)}
              />
            ))}
          </div>

          {/* CENTER MASSIVE INTERACTIVE INDIA MAP */}
          <div
            ref={stageRef}
            tabIndex={0}
            aria-label="Interactive India map"
            onKeyDown={(e) => {
              if (e.key === "Escape") resetView()
              if (e.key === "+" || e.key === "=") zoomBy(1.35)
              if (e.key === "-") zoomBy(1 / 1.35)
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              handlePointerUp()
              handleLeave()
            }}
            onDoubleClick={handleDoubleClick}
            className={`relative overflow-hidden rounded-2xl border border-[#C6DCE8] bg-gradient-to-b from-[#DCEEF7] via-[#E5F2F8] to-[#DCEEF4] outline-none focus-visible:ring-2 focus-visible:ring-[#329ACD] ${
              zoomLevel > 1.05 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : ""
            }`}
          >
            {/* Compact Corner Zoom Buttons */}
            <div
              data-map-control
              className="absolute right-3 top-3 z-20 flex flex-col overflow-hidden rounded-xl border border-[#C6DCE8] bg-white/95 shadow-sm backdrop-blur-md"
            >
              <button
                type="button"
                onClick={() => zoomBy(1.38)}
                aria-label="Zoom in"
                className="flex h-9 w-9 items-center justify-center text-[#293E52] transition-colors hover:bg-[#EEF6FB] hover:text-[#329ACD]"
              >
                <Plus className="h-4 w-4" />
              </button>
              <div className="h-px bg-[#DCE6EC]" />
              <button
                type="button"
                onClick={() => zoomBy(1 / 1.38)}
                aria-label="Zoom out"
                className="flex h-9 w-9 items-center justify-center text-[#293E52] transition-colors hover:bg-[#EEF6FB] hover:text-[#329ACD]"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>

            {/* Tightly Cropped, Full-Size Inline SVG */}
            <div className="w-full p-2 sm:p-3">
              <svg
                ref={svgRef}
                viewBox={`${FULL_VIEW.x} ${FULL_VIEW.y} ${FULL_VIEW.w} ${FULL_VIEW.h}`}
                className={`mx-auto block h-auto max-h-[760px] w-full select-none ${zoomLevel > 1.05 ? "touch-none" : ""}`}
                role="img"
                aria-label="India Map"
              >
                <defs>
                  {/* Crisp light ocean coordinate graticule */}
                  <pattern id={`grid-${uid}`} width="64" height="64" patternUnits="userSpaceOnUse">
                    <path d="M 64 0 L 0 0 0 64" fill="none" stroke="#6FA9C9" strokeWidth="0.8" opacity="0.22" />
                    <circle cx="0" cy="0" r="1.4" fill="#5A97BA" opacity="0.28" />
                  </pattern>

                  {/* Vibrant project state fill */}
                  <linearGradient id={`proj-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#65C97D" />
                    <stop offset="100%" stopColor="#4CB3C9" />
                  </linearGradient>

                  {/* Focused/Hovered project state fill */}
                  <linearGradient id={`proj-hot-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#2DA84E" />
                    <stop offset="100%" stopColor="#238FB0" />
                  </linearGradient>

                  {/* Subtle bright water halo around India */}
                  <radialGradient id={`aura-${uid}`} cx="45%" cy="55%" r="54%">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#DCEEF7" stopOpacity="0" />
                  </radialGradient>

                  {/* Crisp landmass shadow against sky-blue ocean */}
                  <filter id={`land-sh-${uid}`} x="-8%" y="-8%" width="116%" height="116%">
                    <feDropShadow dx="0" dy="8" stdDeviation="10" floodColor="#293E52" floodOpacity="0.16" />
                  </filter>

                  {/* Active state elevation glow */}
                  <filter id={`glow-${uid}`} x="-16%" y="-16%" width="132%" height="132%">
                    <feDropShadow dx="0" dy="4" stdDeviation="7" floodColor="#15803D" floodOpacity="0.38" />
                  </filter>
                </defs>

                {/* Light Ocean Graticule Backdrop */}
                <rect x="-260" y="-260" width="1560" height="1608" fill={`url(#grid-${uid})`} />
                <ellipse cx="470" cy="580" rx="490" ry="520" fill={`url(#aura-${uid})`} />

                {/* All 34 States — crisp light land with clear borders against blue ocean */}
                <g filter={`url(#land-sh-${uid})`}>
                  {INDIA_STATES.map((stateObj) => {
                    const stateProjects = projectsByState.get(stateObj.id)
                    const isActiveState = Boolean(stateProjects?.length)
                    const isFocused = focusedStateId === stateObj.id
                    const isInactiveHover = !isActiveState && hoveredStateId === stateObj.id

                    let fill = "#F8FBF9"
                    let stroke = "#8BA6B8"
                    let strokeW = 1.7

                    if (isActiveState) {
                      fill = isFocused ? `url(#proj-hot-${uid})` : `url(#proj-${uid})`
                      stroke = "#FFFFFF"
                      strokeW = isFocused ? 3.2 : 2.3
                    } else if (isInactiveHover) {
                      fill = "#D6EAF4"
                      stroke = "#293E52"
                      strokeW = 2.2
                    }

                    return (
                      <path
                        key={stateObj.id}
                        d={stateObj.d}
                        fill={fill}
                        fillRule="evenodd"
                        stroke={stroke}
                        strokeWidth={strokeW}
                        strokeLinejoin="round"
                        role={isActiveState ? "button" : undefined}
                        tabIndex={isActiveState ? 0 : undefined}
                        aria-label={stateObj.name}
                        onMouseEnter={(e) => handleEnterState(e, stateObj)}
                        onMouseLeave={handleLeave}
                        onFocus={() => isActiveState && setHoveredStateId(stateObj.id)}
                        onBlur={() => isActiveState && setHoveredStateId(null)}
                        onClick={() => {
                          if (dragRef.current.moved || !isActiveState) return
                          toggleState(stateObj.id)
                        }}
                        onKeyDown={(e) => {
                          if (!isActiveState) return
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            toggleState(stateObj.id)
                          }
                        }}
                        className={`transition-[fill,stroke] duration-200 outline-none ${
                          isActiveState ? "cursor-pointer" : "cursor-default"
                        }`}
                      />
                    )
                  })}
                </g>

                {/* Crisp Elevated Border Layer on Top */}
                <g className="pointer-events-none">
                  {topStates.map((stateObj) => {
                    const isActiveState = projectsByState.has(stateObj.id)
                    const isFocused = focusedStateId === stateObj.id
                    if (!isActiveState) {
                      return (
                        <path
                          key={`hl-${stateObj.id}`}
                          d={stateObj.d}
                          fill="none"
                          stroke="#293E52"
                          strokeWidth="2.4"
                          strokeLinejoin="round"
                        />
                      )
                    }
                    return (
                      <path
                        key={`hl-${stateObj.id}`}
                        d={stateObj.d}
                        fill={isFocused ? `url(#proj-hot-${uid})` : "none"}
                        fillRule="evenodd"
                        stroke="#FFFFFF"
                        strokeWidth={isFocused ? 4 : 2.3}
                        strokeLinejoin="round"
                        filter={isFocused ? `url(#glow-${uid})` : undefined}
                        opacity={isFocused ? 1 : 0.9}
                      />
                    )
                  })}
                </g>

                {/* Animated Flowing Network Arcs */}
                <g className="pointer-events-none">
                  {arcs.map((arc) => {
                    const isHot = focusedProjectId
                      ? arc.fromId === focusedProjectId || arc.toId === focusedProjectId
                      : focusedStateId === "Tamil-Nadu"
                      ? projectById.get(arc.fromId)?.stateId === "Tamil-Nadu" ||
                        projectById.get(arc.toId)?.stateId === "Tamil-Nadu"
                      : false
                    const isDim = hasProjectFocus && !isHot
                    return (
                      <g key={arc.key}>
                        <path
                          d={arc.d}
                          fill="none"
                          stroke={isHot ? "#15803D" : "#1F6F8B"}
                          strokeWidth={isHot ? 3.4 : 1.7}
                          strokeOpacity={isHot ? 0.34 : isDim ? 0.08 : 0.25}
                          strokeLinecap="round"
                        />
                        <path
                          d={arc.d}
                          fill="none"
                          stroke={isHot ? "#FFFFFF" : "#15803D"}
                          strokeWidth={isHot ? 2.4 : 1.7}
                          strokeDasharray={isHot ? "8 10" : "4 13"}
                          strokeLinecap="round"
                          strokeOpacity={isHot ? 0.96 : isDim ? 0.14 : 0.62}
                          className={isHot ? "dli-arc-flow-fast" : "dli-arc-flow"}
                        />
                      </g>
                    )
                  })}
                </g>

                {/* Crisp State Labels */}
                <g className="pointer-events-none">
                  {activeStateIds.map((stateId) => {
                    const stateMeta = STATE_BY_ID.get(stateId)
                    if (!stateMeta) return null
                    if (stateId === "Tamil-Nadu" && showTnSiteLabels) return null
                    const isFocused = focusedStateId === stateId
                    const isNeighbor = hasProjectFocus && connectedStateIds.has(stateId)
                    const off = LABEL_OFFSETS[stateId] || { dx: 0, dy: -22, label: stateMeta.name }
                    const lx = stateMeta.cx + off.dx
                    const ly = stateMeta.cy + off.dy

                    return (
                      <g
                        key={`lbl-${stateId}`}
                        transform={`translate(${lx.toFixed(1)}, ${ly.toFixed(1)})`}
                        opacity={hasProjectFocus && !isNeighbor ? 0.55 : 1}
                        className="transition-opacity duration-200"
                      >
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={Math.max(17, 23 * markerScale)}
                          fontWeight={isFocused ? 800 : 700}
                          fill={isFocused ? "#FFFFFF" : "#1B3347"}
                          stroke={isFocused ? "#1B3347" : "#FFFFFF"}
                          strokeWidth="6"
                          strokeLinejoin="round"
                          style={{ paintOrder: "stroke" }}
                        >
                          {off.label}
                        </text>
                      </g>
                    )
                  })}

                  {/* Individual Tamil Nadu Site Labels (shown when zoomed in or hovering TN) */}
                  {showTnSiteLabels &&
                    bottomProjects.map((p) => {
                      const off = SITE_LABEL_OFFSETS[p.id] || { dx: 16, dy: 0, anchor: "start" }
                      const isFocused = focusedProjectId === p.id
                      return (
                        <g
                          key={`site-lbl-${p.id}`}
                          transform={`translate(${(p.svgX + off.dx * markerScale).toFixed(1)}, ${(p.svgY + off.dy).toFixed(1)})`}
                        >
                          <text
                            textAnchor={off.anchor}
                            dominantBaseline="central"
                            fontSize={Math.max(13, 18 * markerScale)}
                            fontWeight={isFocused ? 800 : 700}
                            fill={isFocused ? "#FFFFFF" : "#1B3347"}
                            stroke={isFocused ? "#1B3347" : "#FFFFFF"}
                            strokeWidth="5"
                            strokeLinejoin="round"
                            style={{ paintOrder: "stroke" }}
                          >
                            {p.city}
                          </text>
                        </g>
                      )
                    })}
                </g>

                {/* Wind Turbine Beacon Pins */}
                <g>
                  {projects.map((p) => {
                    const isFocused =
                      focusedProjectId === p.id ||
                      (!focusedProjectId && focusedStateId === p.stateId)
                    const isSelected =
                      selectedId === p.id ||
                      (selectedId === p.stateId && Boolean(p.isSite))
                    const pinScale = (p.isSite ? 0.8 : 1) * markerScale
                    return (
                      <g
                        key={`pin-${p.id}`}
                        transform={`translate(${p.svgX.toFixed(1)}, ${p.svgY.toFixed(1)}) scale(${pinScale.toFixed(3)})`}
                        role="button"
                        tabIndex={0}
                        aria-label={p.value ? `${p.city} - ${p.value}` : p.city}
                        onMouseEnter={(e) => handleEnterProject(e, p)}
                        onMouseLeave={handleLeave}
                        onFocus={() => {
                          setHoveredProjectId(p.id)
                          setHoveredStateId(p.stateId)
                        }}
                        onBlur={handleLeave}
                        onClick={(e) => {
                          e.stopPropagation()
                          if (dragRef.current.moved) return
                          toggleProject(p)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault()
                            toggleProject(p)
                          }
                        }}
                        className="cursor-pointer outline-none"
                      >
                        <circle
                          cx="0"
                          cy="0"
                          r={isFocused ? 22 : 16}
                          fill={isFocused ? "#FFFFFF" : "#15803D"}
                          opacity="0.45"
                          className="dli-beacon-ring pointer-events-none"
                        />
                        {isSelected && (
                          <circle
                            cx="0"
                            cy="0"
                            r="22"
                            fill="none"
                            stroke="#FFFFFF"
                            strokeWidth="2.8"
                            strokeDasharray="5 4"
                          />
                        )}
                        <circle cx="0" cy="0" r="25" fill="transparent" />
                        <circle
                          cx="0"
                          cy="0"
                          r={isFocused ? 16 : 13.5}
                          fill={isFocused ? "#293E52" : "#0891B2"}
                          stroke="#FFFFFF"
                          strokeWidth="3"
                          className="transition-all duration-200"
                        />
                        {/* Crisp miniature spinning wind turbine */}
                        <g className="pointer-events-none">
                          <polygon points="-1.4,8.5 -0.7,-1 0.7,-1 1.4,8.5" fill="#FFFFFF" />
                          <g transform="translate(0, -1)">
                            <g
                              className={isFocused ? "animate-[spin_1.6s_linear_infinite]" : "animate-[spin_5s_linear_infinite]"}
                              style={{ transformOrigin: "0px 0px" }}
                            >
                              <path d="M0,0 C-1,-4.5 -0.3,-8.5 0,-8.5 C0.3,-8.5 1,-4.5 0,0 Z" fill="#FFFFFF" />
                              <path d="M0,0 C4.2,1.4 7.6,4.5 7.4,4.8 C7.2,5.1 3.5,3.1 0,0 Z" fill="#FFFFFF" />
                              <path d="M0,0 C-3.5,3.1 -7.2,5.1 -7.4,4.8 C-7.6,4.5 -4.2,1.4 0,0 Z" fill="#FFFFFF" />
                            </g>
                            <circle cx="0" cy="0" r="1.5" fill="#E0F2FE" />
                          </g>
                        </g>
                      </g>
                    )
                  })}
                </g>
              </svg>
            </div>

            {/* Minimal Floating Tooltip (shows name for ALL 34 states) */}
            <AnimatePresence>
              {tooltip.visible && tooltip.label && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.92 }}
                  transition={{ duration: 0.12 }}
                  style={{ left: tooltipLeft, top: tooltipTop }}
                  className="pointer-events-none absolute z-30 hidden whitespace-nowrap rounded-lg bg-[#293E52] px-3 py-1.5 text-xs font-bold text-white shadow-lg sm:block"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        tooltip.active
                          ? "bg-[#4ADE80]"
                          : "bg-[#7DD3FC]"
                      }`}
                    />
                    {tooltip.label}
                    {tooltip.value && <span className="text-[#4ADE80]">• {tooltip.value}</span>}
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* RIGHT STATE CARDS (Desktop) */}
          <div className="hidden flex-col gap-5 lg:flex">
            {rightProjects.map((project) => (
              <StateCard
                key={project.id}
                project={project}
                isHovered={hoveredProjectId === project.id}
                isSelected={selectedId === project.id}
                onHover={() => {
                  setHoveredProjectId(project.id)
                  setHoveredStateId(project.stateId)
                }}
                onLeave={handleLeave}
                onClick={() => toggleProject(project)}
              />
            ))}
          </div>

          {/* MOBILE / TABLET ALL LOCATION CARDS */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:hidden">
            {projects.map((project) => (
              <StateCard
                key={project.id}
                project={project}
                isHovered={hoveredProjectId === project.id}
                isSelected={selectedId === project.id}
                onHover={() => {
                  setHoveredProjectId(project.id)
                  setHoveredStateId(project.stateId)
                }}
                onLeave={handleLeave}
                onClick={() => toggleProject(project)}
              />
            ))}
          </div>
        </div>

        {/* BOTTOM TAMIL NADU WIND SITES ROW (Desktop) */}
        <div className="relative z-10 mt-5 hidden lg:grid lg:grid-cols-[200px_minmax(0,1fr)_200px] xl:grid-cols-[230px_minmax(0,1fr)_230px] xl:gap-6">
          <div />
          <div className="grid grid-cols-3 gap-4">
            {bottomProjects.map((project) => (
              <StateCard
                key={project.id}
                project={project}
                isHovered={hoveredProjectId === project.id}
                isSelected={selectedId === project.id || selectedId === project.stateId}
                onHover={() => {
                  setHoveredProjectId(project.id)
                  setHoveredStateId(project.stateId)
                }}
                onLeave={handleLeave}
                onClick={() => toggleProject(project)}
              />
            ))}
          </div>
          <div />
        </div>
      </div>
    </section>
  )
}
