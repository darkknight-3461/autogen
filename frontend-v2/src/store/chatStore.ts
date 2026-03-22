import { create } from 'zustand'
import { formatTime } from '../lib/utils'
import { restApi, type Session, type Team } from '../api/rest'

export type MessageRole = 'user' | 'engine' | 'system' | 'sync'

export interface ChatMessage {
  id: string
  role: MessageRole
  content: string
  timestamp: string
  highlights?: string[]
}

export interface AgentNode {
  id: string
  type: 'TRIGGER' | 'FILTER_LOGIC' | 'ACTION'
  label: string
  fields: Record<string, string>
}

interface ChatStore {
  // Entities
  session: Session | null
  team: Team | null
  runId: number | null

  // State
  messages: ChatMessage[]
  nodes: AgentNode[]
  isStreaming: boolean

  // Actions
  initializeWorkspace: () => Promise<void>
  startRun: () => Promise<number | null>
  addMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'> & { id?: string; timestamp?: string }) => void
  addNode: (node: AgentNode) => void
  setStreaming: (val: boolean) => void
  clearSession: () => void
}

export const useChatStore = create<ChatStore>((set, get) => ({
  session: null,
  team: null,
  runId: null,
  messages: [],
  nodes: [],
  isStreaming: false,

  initializeWorkspace: async () => {
    try {
      // Create a new session for this workspace instance
      const session = await restApi.createSession()
      // Fetch available teams list
      const teams = await restApi.listTeams()
      const team = teams.length > 0 ? teams[0] : null
      
      set({ session, team })
    } catch (err) {
      console.error('Failed to initialize workspace:', err)
    }
  },

  startRun: async () => {
    const { session } = get()
    if (!session) return null
    try {
      const runId = await restApi.createRun(session.id)
      set({ runId })
      return runId
    } catch (err) {
      console.error('Failed to create run:', err)
      return null
    }
  },

  addMessage: (msg) =>
    set((s) => ({
      messages: [
        ...s.messages,
        {
          id: msg.id ?? crypto.randomUUID(),
          timestamp: msg.timestamp ?? formatTime(),
          ...msg,
        } as ChatMessage,
      ],
    })),
  addNode: (node) => set((s) => ({ nodes: [...s.nodes, node] })),
  setStreaming: (val) => set({ isStreaming: val }),
  clearSession: () => set({ messages: [], nodes: [], isStreaming: false, runId: null }),
}))
