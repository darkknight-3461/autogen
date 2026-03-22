import React, { useEffect, useRef, useState, KeyboardEvent } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Layers, Library, Variable, ScrollText, Code2,
  HelpCircle, MessageSquare, ChevronRight,
  MousePointer2, Hand, ZoomIn, Layout, RefreshCw,
  Send, Zap, Filter, MoreHorizontal, SquareArrowRight,
} from 'lucide-react'
import { useChatStore, type ChatMessage, type AgentNode, type MessageRole } from '../store/chatStore'
import { useAgentSocket } from '../hooks/useAgentSocket'
import { mapComponentToNodes } from '../lib/autogenMapper'
import { cn } from '../lib/utils'

// ─── Left Sidebar ─────────────────────────────────────── //
const NAV_ITEMS = [
  { id: 'workspace', label: 'Workspace', icon: Layers },
  { id: 'library',   label: 'Library',   icon: Library },
  { id: 'variables', label: 'Variables', icon: Variable },
  { id: 'logs',      label: 'Logs',      icon: ScrollText },
  { id: 'api',       label: 'API',       icon: Code2 },
]

function LeftSidebar() {
  const [active, setActive] = useState('library')
  const { session, team } = useChatStore()
  const usagePct = 62

  return (
    <div className="w-48 flex flex-col bg-k-bg border-r border-k-border h-full shrink-0">
      {/* Project header */}
      <div className="px-4 py-4 border-b border-k-border">
        <div className="flex items-center gap-2 mb-1">
          <div className="w-6 h-6 rounded-sm bg-gradient-to-br from-purple-500 to-k-red flex items-center justify-center">
            <Zap size={12} className="text-white" />
          </div>
          <span className="text-k-white text-sm font-semibold truncate">
            {team ? `Team Workspace ${team.id}` : 'Loading...'}
          </span>
        </div>
        <span className="text-k-muted text-xs font-mono">
          {session ? `Session ${session.id}` : 'Connecting...'}
        </span>
      </div>

      {/* Nav items */}
      <nav className="flex-1 py-2">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = active === id
          return (
            <button
              key={id}
              onClick={() => setActive(id)}
              className={cn(
                'w-full flex items-center gap-3 px-4 py-2 text-xs transition-colors relative',
                isActive
                  ? 'text-k-white bg-k-card'
                  : 'text-k-muted hover:text-k-text hover:bg-k-card/50'
              )}
            >
              {isActive && (
                <span className="absolute left-0 top-1.5 bottom-1.5 w-0.5 bg-k-red rounded-r" />
              )}
              <Icon size={14} />
              {label}
            </button>
          )
        })}
      </nav>

      {/* Bottom: usage + support */}
      <div className="border-t border-k-border px-4 py-4 space-y-4">
        <div>
          <div className="flex justify-between text-xs mb-2">
            <span className="text-k-muted uppercase tracking-wider">Usage Limits</span>
          </div>
          <div className="usage-bar mb-2">
            <div className="usage-bar-fill" style={{ width: `${usagePct}%` }} />
          </div>
          <button className="w-full text-xs py-1.5 border border-k-border rounded text-k-muted hover:border-k-border2 hover:text-k-text transition-colors">
            Upgrade Plan
          </button>
        </div>
        <div className="space-y-1">
          <button className="w-full flex items-center gap-2 text-xs text-k-muted hover:text-k-text transition-colors py-1">
            <HelpCircle size={13} /> Support
          </button>
          <button className="w-full flex items-center gap-2 text-xs text-k-muted hover:text-k-text transition-colors py-1">
            <MessageSquare size={13} /> Feedback
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Terminal Message ─────────────────────────────────── //
function TerminalMessage({ msg }: { msg: ChatMessage }) {
  const renderContent = (text: string, highlights: string[] = []) => {
    if (!highlights.length) return <span>{text}</span>
    const parts = text.split(new RegExp(`(${highlights.join('|')})`, 'g'))
    return (
      <>
        {parts.map((part, i) =>
          highlights.includes(part) ? (
            <span key={i} className="terminal-highlight">{part}</span>
          ) : (
            <span key={i}>{part}</span>
          )
        )}
      </>
    )
  }

  if (msg.role === 'user') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-5"
      >
        <div className="flex items-center gap-2 mb-1.5">
          <span className="font-mono text-xs text-k-muted">{msg.timestamp}</span>
          <span className="text-k-red font-mono text-xs font-semibold">PROMPT:</span>
        </div>
        <p className="text-k-text text-sm ml-14 leading-relaxed">{msg.content}</p>
      </motion.div>
    )
  }

  if (msg.role === 'engine') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-2"
      >
        <p className="text-k-muted text-xs font-mono ml-4 leading-relaxed">
          {renderContent(msg.content, msg.highlights)}
        </p>
      </motion.div>
    )
  }

  if (msg.role === 'sync') {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        className="mb-5 ml-4"
      >
        <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-k-red/10 border border-k-red/20 rounded text-k-red text-xs font-mono">
          <RefreshCw size={10} className="animate-spin-slow" />
          {msg.content}
        </div>
      </motion.div>
    )
  }

  return null
}

// ─── Engine Header ────────────────────────────────────── //
function EngineHeader() {
  return (
    <motion.div
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.1 }}
      className="flex items-center gap-2 mb-2 mt-1"
    >
      <div className="w-4 h-4 rounded-sm bg-k-red/20 border border-k-red/30 flex items-center justify-center">
        <Zap size={9} className="text-k-red" />
      </div>
      <span className="font-mono text-xs text-k-red font-semibold tracking-wider">
        KINETIC_LOGIC_ENGINE
      </span>
    </motion.div>
  )
}

// ─── Terminal Panel ───────────────────────────────────── //
function TerminalPanel() {
  const { messages, isStreaming } = useChatStore()
  const { sendMessage } = useAgentSocket()
  const [inputValue, setInputValue] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const prevMsgCount = useRef(0)

  // Show engine header before first engine message in a group
  const renderMessages = () => {
    const elements: React.ReactNode[] = []
    let showedEngineHeader = false

    messages.forEach((msg, i) => {
      if (msg.role === 'user') {
        showedEngineHeader = false
        elements.push(<TerminalMessage key={msg.id} msg={msg} />)
      } else if (msg.role === 'engine') {
        if (!showedEngineHeader) {
          elements.push(<EngineHeader key={`eh-${i}`} />)
          showedEngineHeader = true
        }
        elements.push(<TerminalMessage key={msg.id} msg={msg} />)
      } else {
        elements.push(<TerminalMessage key={msg.id} msg={msg} />)
      }
    })
    return elements
  }

  useEffect(() => {
    if (messages.length !== prevMsgCount.current) {
      prevMsgCount.current = messages.length
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
    }
  }, [messages])

  const handleSend = () => {
    const trimmed = inputValue.trim()
    if (!trimmed || isStreaming) return
    setInputValue('')
    sendMessage(trimmed)
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') handleSend()
  }

  return (
    <div className="flex flex-col flex-1 bg-k-bg border-r border-k-border h-full min-w-0" style={{ maxWidth: 560 }}>
      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-k-border shrink-0">
        <span className="font-mono text-xs text-k-muted tracking-widest">TERMINAL SHELL V2.4</span>
        <button className="text-k-muted hover:text-k-text transition-colors">
          <MoreHorizontal size={15} />
        </button>
      </div>

      {/* Boot line */}
      <div className="px-4 pt-4 pb-2 font-mono text-xs text-k-muted">
        <span className="text-k-red">system@kinetic:~$</span>{' '}
        <span>init agent --template generic</span>
        <br />
        <span className="text-k-muted/70">Initializing workspace for "Agent_Alpha"...</span>
      </div>

      {/* Messages */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-4 py-2 space-y-1"
      >
        {messages.length === 0 && (
          <div className="text-k-muted/50 text-xs font-mono mt-4">
            Awaiting instructions...{' '}
            <span className="cursor-blink" />
          </div>
        )}
        {renderMessages()}
        {isStreaming && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex items-center gap-1.5 text-k-muted text-xs ml-4"
          >
            <span className="w-1 h-1 rounded-full bg-k-red animate-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-1 h-1 rounded-full bg-k-red animate-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-1 h-1 rounded-full bg-k-red animate-bounce" style={{ animationDelay: '300ms' }} />
          </motion.div>
        )}
      </div>

      {/* Input bar */}
      <div className="shrink-0 border-t border-k-border px-3 py-3">
        <div className="flex items-center gap-2 bg-k-card border border-k-border rounded-lg px-3 py-2">
          <span className="text-k-red font-mono text-xs shrink-0">$</span>
          <input
            ref={inputRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Instruct agent logic..."
            className="flex-1 bg-transparent font-mono text-xs text-k-text outline-none placeholder:text-k-muted/50"
            disabled={isStreaming}
          />
          <button
            onClick={handleSend}
            disabled={isStreaming || !inputValue.trim()}
            className="shrink-0 w-6 h-6 rounded flex items-center justify-center bg-k-red disabled:bg-k-border disabled:cursor-not-allowed hover:bg-k-red-dim transition-colors"
          >
            <SquareArrowRight size={12} className="text-k-bg" />
          </button>
        </div>
      </div>
    </div>
  )
}

// ─── Node Card ────────────────────────────────────────── //
function NodeCard({ node, style }: { node: AgentNode; style?: React.CSSProperties }) {
  const isTrigger = node.type === 'TRIGGER'
  const isFilter = node.type === 'FILTER_LOGIC'

  const iconColor = isTrigger ? 'text-k-red' : 'text-purple-400'
  const borderColor = isTrigger ? 'border-k-red/30' : 'border-purple-400/30'
  const bgColor = isTrigger ? 'bg-k-red/5' : 'bg-purple-400/5'

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.88, y: 10 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      className={cn(
        'absolute w-52 border rounded-lg overflow-hidden shadow-xl',
        borderColor, bgColor
      )}
      style={style}
    >
      {/* Node header */}
      <div className={cn('flex items-center justify-between px-3 py-2 border-b', borderColor)}>
        <div className="flex items-center gap-2">
          {isTrigger ? (
            <Zap size={11} className={iconColor} />
          ) : (
            <Filter size={11} className={iconColor} />
          )}
          <span className={cn('text-xs font-mono font-semibold tracking-wider', iconColor)}>
            {node.type.replace('_', ' ')}
          </span>
        </div>
        {/* Connector dot (right) */}
        <div className={cn('w-2.5 h-2.5 rounded-full border-2', borderColor, isTrigger ? 'bg-k-bg' : 'bg-k-bg')} />
      </div>

      {/* Node body */}
      <div className="px-3 py-2.5 space-y-1.5">
        <div className="text-k-white text-xs font-medium">{node.label}</div>
        {Object.entries(node.fields).map(([k, v]) => (
          <div key={k} className="flex justify-between text-xs">
            <span className="text-k-muted">{k}</span>
            <span className="text-k-text font-mono text-right max-w-[100px] truncate">{v}</span>
          </div>
        ))}
      </div>

      {/* Bottom connector dot */}
      <div className="flex justify-end px-3 pb-1.5">
        <div className={cn('w-2.5 h-2.5 rounded-full border-2', borderColor, 'bg-k-bg')} />
      </div>
    </motion.div>
  )
}

// ─── Canvas Panel ─────────────────────────────────────── //
const NODE_POSITIONS: Record<string, React.CSSProperties> = {
  'trigger-1': { top: 60, left: 40 },
  'filter-1':  { top: 220, left: 160 },
  'action-1':  { top: 380, left: 60 },
}

function getNodePosition(node: AgentNode, index: number): React.CSSProperties {
  if (NODE_POSITIONS[node.id]) return NODE_POSITIONS[node.id]
  // Fallback stagger for unknown node IDs
  return { top: 60 + index * 160, left: 40 + (index % 2) * 120 }
}

function CanvasPanel() {
  const { team } = useChatStore()
  const [tool, setTool] = useState<'select' | 'pan'>('select')

  // Generate canvas nodes from the current team configuration
  const canvasNodes: AgentNode[] = React.useMemo(() => {
    if (!team?.component) return []
    return mapComponentToNodes(team.component)
  }, [team])

  // SVG connector lines between consecutive nodes
  const renderLines = () => {
    if (canvasNodes.length < 2) return null
    return canvasNodes.slice(0, -1).map((_, i) => {
      const fromPos = getNodePosition(canvasNodes[i], i)
      const toPos = getNodePosition(canvasNodes[i + 1], i + 1)
      const x1 = (fromPos.left as number) + 200 // right edge
      const y1 = (fromPos.top as number) + 60   // mid height
      const x2 = toPos.left as number
      const y2 = (toPos.top as number) + 30
      const cx1 = x1 + 40
      const cx2 = x2 - 40
      return (
        <path
          key={i}
          className="canvas-line"
          d={`M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`}
        />
      )
    })
  }

  return (
    <div className="flex flex-col flex-1 bg-k-bg h-full min-w-0">
      {/* Canvas toolbar */}
      <div className="shrink-0 flex items-center gap-3 px-4 py-2.5 border-b border-k-border">
        <div className="flex items-center gap-0.5 bg-k-card border border-k-border rounded p-0.5">
          <button
            onClick={() => setTool('select')}
            className={cn(
              'flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors',
              tool === 'select'
                ? 'bg-k-border2 text-k-white'
                : 'text-k-muted hover:text-k-text'
            )}
          >
            <MousePointer2 size={12} /> Select
          </button>
          <button
            onClick={() => setTool('pan')}
            className={cn(
              'flex items-center gap-1 px-2 py-1 text-xs rounded transition-colors',
              tool === 'pan'
                ? 'bg-k-border2 text-k-white'
                : 'text-k-muted hover:text-k-text'
            )}
          >
            <Hand size={12} /> Pan
          </button>
        </div>
        <span className="text-k-border2">|</span>
        <div className="flex items-center gap-1 text-k-muted">
          <ZoomIn size={13} />
          <span className="text-xs font-mono">100%</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <button className="flex items-center gap-1 px-3 py-1 text-xs border border-k-border rounded text-k-muted hover:border-k-border2 hover:text-k-text transition-colors">
            <Layout size={11} /> Auto-Layout
          </button>
          <button className="flex items-center gap-1 px-3 py-1 text-xs bg-k-red/10 border border-k-red/30 rounded text-k-red hover:bg-k-red/20 transition-colors">
            <Code2 size={11} /> Sync Code
          </button>
        </div>
      </div>

      {/* Canvas area */}
      <div className="flex-1 relative overflow-hidden">
        {/* Background grid */}
        <div className="absolute inset-0 hero-grid opacity-50" />

        {/* Empty state */}
        {canvasNodes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <div className="w-12 h-12 rounded-xl border border-k-border flex items-center justify-center mb-4 opacity-40">
              <Layout size={20} className="text-k-muted" />
            </div>
            <p className="text-k-muted text-xs">
              No team configuration found.
              <br />
              — Select a project from the workspace
            </p>
          </div>
        )}

        {/* SVG connection lines */}
        <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
          <AnimatePresence>{renderLines()}</AnimatePresence>
        </svg>

        {/* Node cards */}
        <AnimatePresence>
          {canvasNodes.map((node, i) => (
            <NodeCard
              key={node.id}
              node={node}
              style={getNodePosition(node, i)}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────── //
export default function AgentBuilderPage() {
  const { initializeWorkspace } = useChatStore()

  useEffect(() => {
    initializeWorkspace()
  }, [initializeWorkspace])

  return (
    <div className="flex h-screen bg-k-bg text-k-text overflow-hidden">
      <LeftSidebar />
      <TerminalPanel />
      <CanvasPanel />
    </div>
  )
}
