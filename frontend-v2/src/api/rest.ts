import axios from 'axios'

const API_BASE = '/api'
const DEFAULT_USER_ID = 'default@user.com'

export interface Session {
  id: number
  created_at: string
  updated_at: string
  user_id: string
}

export interface Team {
  id: number
  created_at: string
  updated_at: string
  user_id: string
  component: any
}

export const restApi = {
  // ── Sessions ──────────────────────────────────────────────────
  async listSessions(): Promise<Session[]> {
    const res = await axios.get(`${API_BASE}/sessions/?user_id=${DEFAULT_USER_ID}`)
    return res.data?.data || []
  },

  async createSession(): Promise<Session> {
    const payload = { user_id: DEFAULT_USER_ID }
    const res = await axios.post(`${API_BASE}/sessions/?user_id=${DEFAULT_USER_ID}`, payload)
    return res.data?.data
  },

  // ── Teams ─────────────────────────────────────────────────────
  async listTeams(): Promise<Team[]> {
    const res = await axios.get(`${API_BASE}/teams/?user_id=${DEFAULT_USER_ID}`)
    return res.data?.data || []
  },

  // ── Runs ──────────────────────────────────────────────────────
  async createRun(sessionId: number): Promise<number> {
    const payload = {
      session_id: sessionId,
      user_id: DEFAULT_USER_ID,
    }
    const res = await axios.post(`${API_BASE}/runs/`, payload)
    return res.data?.data?.run_id
  },
}
