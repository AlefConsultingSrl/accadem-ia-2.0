import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import type { AreaWithQuestions, LocalConnection, NodePosition } from "./types";

interface LogicCanvasProps {
  areas: AreaWithQuestions[];
  connections: LocalConnection[];
  onCreateConnection: (fromId: string, toId: string, areaId: string) => void;
  onEditConnection: (conn: LocalConnection) => void;
  onDeleteConnection: (connId: string) => void;
}

// Layout constants
const AREA_PADDING = 40;
const QUESTION_RADIUS = 28;
const AREA_GAP = 60;
const QUESTION_GAP = 20;
const TOOLTIP_MAX_H = 400;
const LONG_PRESS_MS = 600;

function computeLayout(areas: AreaWithQuestions[]): {
  nodes: NodePosition[];
  areaRects: { id: string; x: number; y: number; w: number; h: number; label: string; fullText: string }[];
} {
  const nodes: NodePosition[] = [];
  const areaRects: { id: string; x: number; y: number; w: number; h: number; label: string; fullText: string }[] = [];

  let offsetX = AREA_GAP;

  areas.forEach((area) => {
    const visibleQuestions = area.questions;
    const cols = Math.max(2, Math.ceil(Math.sqrt(visibleQuestions.length)));
    const rows = Math.ceil(visibleQuestions.length / cols);

    const innerW = cols * (QUESTION_RADIUS * 2 + QUESTION_GAP) + AREA_PADDING;
    const innerH = Math.max(rows * (QUESTION_RADIUS * 2 + QUESTION_GAP) + AREA_PADDING * 2, 120);

    const areaX = offsetX;
    const areaY = 80;

    areaRects.push({
      id: area.id,
      x: areaX,
      y: areaY,
      w: innerW,
      h: innerH,
      label: `[${area.numero_area}.0]`,
      fullText: area.contenuto_testo,
    });

    visibleQuestions.forEach((q, qIdx) => {
      const col = qIdx % cols;
      const row = Math.floor(qIdx / cols);
      const qx = areaX + AREA_PADDING / 2 + col * (QUESTION_RADIUS * 2 + QUESTION_GAP) + QUESTION_RADIUS + QUESTION_GAP / 2;
      const qy = areaY + AREA_PADDING * 1.5 + row * (QUESTION_RADIUS * 2 + QUESTION_GAP) + QUESTION_RADIUS;

      nodes.push({
        id: q.id,
        x: qx,
        y: qy,
        type: "question",
        areaId: area.id,
        label: `[${area.numero_area}.${q.numero_domanda}]`,
        fullText: q.contenuto_testo,
      });
    });

    offsetX += innerW + AREA_GAP;
  });

  return { nodes, areaRects };
}

export default function LogicCanvas({
  areas,
  connections,
  onCreateConnection,
  onEditConnection,
  onDeleteConnection,
}: LogicCanvasProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  // Dragging state
  const [nodePositions, setNodePositions] = useState<Map<string, { x: number; y: number }>>(new Map());
  const [areaOffsets, setAreaOffsets] = useState<Map<string, { dx: number; dy: number }>>(new Map());
  const [dragging, setDragging] = useState<string | null>(null);
  const [draggingArea, setDraggingArea] = useState<string | null>(null);
  const dragStart = useRef<{ x: number; y: number; origX: number; origY: number }>({ x: 0, y: 0, origX: 0, origY: 0 });

  // Connection drawing state
  const [connecting, setConnecting] = useState<{ fromId: string; areaId: string } | null>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);

  // Tooltip
  const [tooltip, setTooltip] = useState<{ text: string; x: number; y: number } | null>(null);
  const tooltipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Selected connection (for delete)
  const [selectedConn, setSelectedConn] = useState<string | null>(null);

  // Long-press state for touch connection creation
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggered = useRef(false);
  const [connectingTouch, setConnectingTouch] = useState(false);

  // Compute base layout
  const { nodes: baseNodes, areaRects: baseAreaRects } = useMemo(() => computeLayout(areas), [areas]);

  // Apply position overrides
  const getNodePos = useCallback((node: NodePosition) => {
    const override = nodePositions.get(node.id);
    const areaOffset = areaOffsets.get(node.areaId) || { dx: 0, dy: 0 };
    if (override) return { x: override.x + areaOffset.dx, y: override.y + areaOffset.dy };
    return { x: node.x + areaOffset.dx, y: node.y + areaOffset.dy };
  }, [nodePositions, areaOffsets]);

  const getAreaRect = useCallback((rect: typeof baseAreaRects[0]) => {
    const offset = areaOffsets.get(rect.id) || { dx: 0, dy: 0 };
    return { ...rect, x: rect.x + offset.dx, y: rect.y + offset.dy };
  }, [areaOffsets]);

  // Canvas dimensions
  const canvasW = useMemo(() => {
    const maxX = baseAreaRects.reduce((max, r) => {
      const offset = areaOffsets.get(r.id) || { dx: 0, dy: 0 };
      return Math.max(max, r.x + r.w + offset.dx);
    }, 0);
    return Math.max(maxX + 100, 800);
  }, [baseAreaRects, areaOffsets]);

  const canvasH = useMemo(() => {
    const maxY = baseAreaRects.reduce((max, r) => {
      const offset = areaOffsets.get(r.id) || { dx: 0, dy: 0 };
      return Math.max(max, r.y + r.h + offset.dy);
    }, 0);
    return Math.max(maxY + 100, 500);
  }, [baseAreaRects, areaOffsets]);

  // SVG coordinate helpers
  const getSvgPoint = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return { x: clientX - rect.left, y: clientY - rect.top };
  }, []);

  const getSvgPointFromMouse = useCallback((e: React.MouseEvent) => {
    return getSvgPoint(e.clientX, e.clientY);
  }, [getSvgPoint]);

  // Find node at position
  const findNodeAt = useCallback((pt: { x: number; y: number }, excludeId?: string) => {
    for (const node of baseNodes) {
      if (excludeId && node.id === excludeId) continue;
      const pos = getNodePos(node);
      const dist = Math.sqrt((pt.x - pos.x) ** 2 + (pt.y - pos.y) ** 2);
      if (dist <= QUESTION_RADIUS) return node;
    }
    return null;
  }, [baseNodes, getNodePos]);

  // ===== MOUSE HANDLERS (desktop — unchanged) =====

  const handleMouseDown = useCallback((e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    const pt = getSvgPointFromMouse(e);
    const node = baseNodes.find(n => n.id === nodeId);
    if (!node) return;
    const pos = getNodePos(node);
    dragStart.current = { x: pt.x, y: pt.y, origX: pos.x, origY: pos.y };
    setDragging(nodeId);
  }, [baseNodes, getNodePos, getSvgPointFromMouse]);

  const handleAreaMouseDown = useCallback((e: React.MouseEvent, areaId: string) => {
    e.stopPropagation();
    const pt = getSvgPointFromMouse(e);
    const offset = areaOffsets.get(areaId) || { dx: 0, dy: 0 };
    dragStart.current = { x: pt.x, y: pt.y, origX: offset.dx, origY: offset.dy };
    setDraggingArea(areaId);
  }, [areaOffsets, getSvgPointFromMouse]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const pt = getSvgPointFromMouse(e);

    if (dragging) {
      const dx = pt.x - dragStart.current.x;
      const dy = pt.y - dragStart.current.y;
      setNodePositions(prev => {
        const next = new Map(prev);
        const node = baseNodes.find(n => n.id === dragging);
        if (node) {
          const areaOffset = areaOffsets.get(node.areaId) || { dx: 0, dy: 0 };
          next.set(dragging, {
            x: dragStart.current.origX + dx - areaOffset.dx,
            y: dragStart.current.origY + dy - areaOffset.dy,
          });
        }
        return next;
      });
    } else if (draggingArea) {
      const dx = pt.x - dragStart.current.x;
      const dy = pt.y - dragStart.current.y;
      setAreaOffsets(prev => {
        const next = new Map(prev);
        next.set(draggingArea, {
          dx: dragStart.current.origX + dx,
          dy: dragStart.current.origY + dy,
        });
        return next;
      });
    } else if (connecting) {
      setMousePos(pt);
    }
  }, [dragging, draggingArea, connecting, baseNodes, areaOffsets, getSvgPointFromMouse]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    if (connecting) {
      const pt = getSvgPointFromMouse(e);
      const targetNode = findNodeAt(pt, connecting.fromId);
      if (targetNode && targetNode.areaId === connecting.areaId) {
        onCreateConnection(connecting.fromId, targetNode.id, connecting.areaId);
      }
      setConnecting(null);
      setMousePos(null);
    }
    setDragging(null);
    setDraggingArea(null);
  }, [connecting, findNodeAt, onCreateConnection, getSvgPointFromMouse]);

  // Right-click to start connection (desktop)
  const handleNodeRightClick = useCallback((e: React.MouseEvent, nodeId: string, areaId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setConnecting({ fromId: nodeId, areaId });
    setMousePos(getSvgPointFromMouse(e));
  }, [getSvgPointFromMouse]);

  // ===== TOUCH HANDLERS =====

  const handleTouchStart = useCallback((e: React.TouchEvent, nodeId: string) => {
    e.stopPropagation();
    const touch = e.touches[0];
    const pt = getSvgPoint(touch.clientX, touch.clientY);
    const node = baseNodes.find(n => n.id === nodeId);
    if (!node) return;
    const pos = getNodePos(node);
    dragStart.current = { x: pt.x, y: pt.y, origX: pos.x, origY: pos.y };

    longPressTriggered.current = false;

    // Start long-press timer for connection mode
    longPressTimer.current = setTimeout(() => {
      longPressTriggered.current = true;
      setConnecting({ fromId: nodeId, areaId: node.areaId });
      setConnectingTouch(true);
      setMousePos(pt);
      // Vibrate for haptic feedback if available
      if (navigator.vibrate) navigator.vibrate(50);
    }, LONG_PRESS_MS);

    setDragging(nodeId);
  }, [baseNodes, getNodePos, getSvgPoint]);

  const handleAreaTouchStart = useCallback((e: React.TouchEvent, areaId: string) => {
    e.stopPropagation();
    const touch = e.touches[0];
    const pt = getSvgPoint(touch.clientX, touch.clientY);
    const offset = areaOffsets.get(areaId) || { dx: 0, dy: 0 };
    dragStart.current = { x: pt.x, y: pt.y, origX: offset.dx, origY: offset.dy };
    longPressTriggered.current = false;
    setDraggingArea(areaId);
  }, [areaOffsets, getSvgPoint]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    const pt = getSvgPoint(touch.clientX, touch.clientY);

    // Cancel long press if finger moved too far
    if (longPressTimer.current) {
      const dx = Math.abs(pt.x - dragStart.current.x);
      const dy = Math.abs(pt.y - dragStart.current.y);
      if (dx > 10 || dy > 10) {
        clearTimeout(longPressTimer.current);
        longPressTimer.current = null;
      }
    }

    if (connecting && connectingTouch) {
      // In touch connection mode — show line to finger
      e.preventDefault();
      setMousePos(pt);
    } else if (dragging && !longPressTriggered.current) {
      e.preventDefault();
      const dx = pt.x - dragStart.current.x;
      const dy = pt.y - dragStart.current.y;
      setNodePositions(prev => {
        const next = new Map(prev);
        const node = baseNodes.find(n => n.id === dragging);
        if (node) {
          const areaOffset = areaOffsets.get(node.areaId) || { dx: 0, dy: 0 };
          next.set(dragging, {
            x: dragStart.current.origX + dx - areaOffset.dx,
            y: dragStart.current.origY + dy - areaOffset.dy,
          });
        }
        return next;
      });
    } else if (draggingArea) {
      e.preventDefault();
      const dx = pt.x - dragStart.current.x;
      const dy = pt.y - dragStart.current.y;
      setAreaOffsets(prev => {
        const next = new Map(prev);
        next.set(draggingArea, {
          dx: dragStart.current.origX + dx,
          dy: dragStart.current.origY + dy,
        });
        return next;
      });
    }
  }, [connecting, connectingTouch, dragging, draggingArea, baseNodes, areaOffsets, getSvgPoint]);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    // Clear long-press timer
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }

    if (connecting && connectingTouch) {
      // Find target node under last touch position
      const touch = e.changedTouches[0];
      const pt = getSvgPoint(touch.clientX, touch.clientY);
      const targetNode = findNodeAt(pt, connecting.fromId);
      if (targetNode && targetNode.areaId === connecting.areaId) {
        onCreateConnection(connecting.fromId, targetNode.id, connecting.areaId);
      }
      setConnecting(null);
      setConnectingTouch(false);
      setMousePos(null);
    }

    setDragging(null);
    setDraggingArea(null);
    longPressTriggered.current = false;
  }, [connecting, connectingTouch, findNodeAt, onCreateConnection, getSvgPoint]);

  // Tooltip handlers
  const handleNodeHover = useCallback((text: string, x: number, y: number) => {
    tooltipTimer.current = setTimeout(() => {
      setTooltip({ text, x, y });
    }, 1000);
  }, []);

  const handleNodeLeave = useCallback(() => {
    if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
    setTooltip(null);
  }, []);

  // Key handler for delete
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.key === "Delete" || e.key === "Backspace") && selectedConn) {
        onDeleteConnection(selectedConn);
        setSelectedConn(null);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [selectedConn, onDeleteConnection]);

  // Detect touch device
  const isTouchDevice = useMemo(() => {
    return typeof window !== "undefined" && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
  }, []);

  // Draw arrow between two points
  const drawArrow = (x1: number, y1: number, x2: number, y2: number, key: string, isSelected: boolean, onClick: () => void) => {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const endX = x2 - QUESTION_RADIUS * Math.cos(angle);
    const endY = y2 - QUESTION_RADIUS * Math.sin(angle);
    const startX = x1 + QUESTION_RADIUS * Math.cos(angle);
    const startY = y1 + QUESTION_RADIUS * Math.sin(angle);

    const arrowLen = 10;
    const arrowAngle = Math.PI / 6;
    const ax1 = endX - arrowLen * Math.cos(angle - arrowAngle);
    const ay1 = endY - arrowLen * Math.sin(angle - arrowAngle);
    const ax2 = endX - arrowLen * Math.cos(angle + arrowAngle);
    const ay2 = endY - arrowLen * Math.sin(angle + arrowAngle);

    return (
      <g key={key} onClick={(e) => { e.stopPropagation(); onClick(); }} className="cursor-pointer">
        <line
          x1={startX} y1={startY} x2={endX} y2={endY}
          stroke={isSelected ? "hsl(var(--primary))" : "hsl(var(--foreground))"}
          strokeWidth={isSelected ? 3 : 2}
          opacity={0.7}
        />
        {/* Hit area — larger on touch */}
        <line
          x1={startX} y1={startY} x2={endX} y2={endY}
          stroke="transparent"
          strokeWidth={isTouchDevice ? 24 : 12}
        />
        <polygon
          points={`${endX},${endY} ${ax1},${ay1} ${ax2},${ay2}`}
          fill={isSelected ? "hsl(var(--primary))" : "hsl(var(--foreground))"}
          opacity={0.7}
        />
      </g>
    );
  };

  const instructionText = isTouchDevice
    ? "💡 Trascina cerchi/aree per riposizionare. Tieni premuto un cerchio per creare un collegamento. Tap su una freccia per modificare."
    : "💡 Trascina cerchi/aree per riposizionare. Click destro su un cerchio e trascina verso un altro (stessa area) per creare un collegamento. Click su una freccia per modificare. Canc per eliminare.";

  return (
    <div className="w-full h-full overflow-auto bg-muted/30">
      <div className="p-2 text-xs text-muted-foreground bg-card border-b border-border">
        {instructionText}
      </div>
      <svg
        ref={svgRef}
        width={canvasW}
        height={canvasH}
        className="select-none touch-none"
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={() => setSelectedConn(null)}
      >
        {/* Area rectangles */}
        {baseAreaRects.map((rect) => {
          const r = getAreaRect(rect);
          return (
            <g key={`area-${r.id}`}>
              <rect
                x={r.x}
                y={r.y}
                width={r.w}
                height={r.h}
                rx={16}
                fill="hsl(var(--card))"
                stroke="hsl(var(--border))"
                strokeWidth={2}
                className="cursor-grab"
                onMouseDown={(e) => handleAreaMouseDown(e, r.id)}
                onTouchStart={(e) => handleAreaTouchStart(e, r.id)}
                onMouseEnter={() => handleNodeHover(r.fullText, r.x + r.w / 2, r.y - 10)}
                onMouseLeave={handleNodeLeave}
              />
              <text
                x={r.x + r.w / 2}
                y={r.y + 20}
                textAnchor="middle"
                fill="hsl(var(--foreground))"
                fontSize={13}
                fontWeight={700}
                fontFamily="var(--font-display)"
                className="pointer-events-none"
              >
                {r.label} {r.fullText.slice(0, 30)}{r.fullText.length > 30 ? "…" : ""}
              </text>
            </g>
          );
        })}

        {/* Chronological lines between areas */}
        {baseAreaRects.map((rect, i) => {
          if (i === 0) return null;
          const prev = getAreaRect(baseAreaRects[i - 1]);
          const curr = getAreaRect(rect);
          return (
            <line
              key={`chrono-${i}`}
              x1={prev.x + prev.w}
              y1={prev.y + prev.h / 2}
              x2={curr.x}
              y2={curr.y + curr.h / 2}
              stroke="hsl(var(--muted-foreground))"
              strokeWidth={1.5}
              strokeDasharray="6 4"
              opacity={0.5}
            />
          );
        })}

        {/* Connections */}
        {connections.map((conn) => {
          const fromNode = baseNodes.find(n => n.id === conn.question_from_id);
          const toNode = baseNodes.find(n => n.id === conn.question_to_id);
          if (!fromNode || !toNode) return null;
          const fromPos = getNodePos(fromNode);
          const toPos = getNodePos(toNode);
          return drawArrow(
            fromPos.x, fromPos.y,
            toPos.x, toPos.y,
            `conn-${conn.id}`,
            selectedConn === conn.id,
            () => {
              setSelectedConn(conn.id);
              onEditConnection(conn);
            }
          );
        })}

        {/* Connection being drawn */}
        {connecting && mousePos && (() => {
          const fromNode = baseNodes.find(n => n.id === connecting.fromId);
          if (!fromNode) return null;
          const fromPos = getNodePos(fromNode);
          return (
            <line
              x1={fromPos.x}
              y1={fromPos.y}
              x2={mousePos.x}
              y2={mousePos.y}
              stroke="hsl(var(--primary))"
              strokeWidth={2}
              strokeDasharray="5 3"
              opacity={0.8}
              className="pointer-events-none"
            />
          );
        })()}

        {/* Question nodes */}
        {baseNodes.map((node) => {
          const pos = getNodePos(node);
          const isConnecting = connecting?.fromId === node.id;
          return (
            <g key={`node-${node.id}`}>
              <circle
                cx={pos.x}
                cy={pos.y}
                r={QUESTION_RADIUS}
                fill={isConnecting ? "hsl(var(--primary))" : "hsl(var(--secondary))"}
                stroke="hsl(var(--primary))"
                strokeWidth={isConnecting ? 3 : 1.5}
                className="cursor-grab"
                onMouseDown={(e) => {
                  if (e.button === 0 && !connecting) handleMouseDown(e, node.id);
                }}
                onTouchStart={(e) => handleTouchStart(e, node.id)}
                onContextMenu={(e) => handleNodeRightClick(e, node.id, node.areaId)}
                onMouseEnter={() => handleNodeHover(node.fullText, pos.x, pos.y - QUESTION_RADIUS - 10)}
                onMouseLeave={handleNodeLeave}
              />
              <text
                x={pos.x}
                y={pos.y + 4}
                textAnchor="middle"
                fill={isConnecting ? "hsl(var(--primary-foreground))" : "hsl(var(--secondary-foreground))"}
                fontSize={11}
                fontWeight={600}
                fontFamily="monospace"
                className="pointer-events-none"
              >
                {node.label}
              </text>
            </g>
          );
        })}

        {/* Tooltip */}
        {tooltip && (
          <foreignObject x={tooltip.x - 150} y={tooltip.y - 10} width={300} height={TOOLTIP_MAX_H}>
            <div
              className="bg-popover text-popover-foreground border border-border rounded-md p-2 text-xs shadow-lg overflow-y-auto"
              style={{ maxHeight: TOOLTIP_MAX_H }}
            >
              {tooltip.text}
            </div>
          </foreignObject>
        )}
      </svg>
    </div>
  );
}
